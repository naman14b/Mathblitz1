"""Unit and API Tests for Google Play In-App Billing verification endpoint."""
import base64
import json
import pytest
from unittest.mock import MagicMock
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from fastapi.testclient import TestClient

from backend.db import get_db
from backend.models import GooglePlayPurchase
from backend.server import app


class InMemoryBillingDB:
    def __init__(self):
        self.purchases = {}  # purchase_token -> GooglePlayPurchase

    async def execute(self, stmt):
        stmt_str = str(stmt)
        result_mock = MagicMock()
        if "FROM google_play_purchases" in stmt_str:
            token = None
            for param in stmt.compile().params.values():
                if isinstance(param, str) and param in self.purchases:
                    token = param
                    break
                elif isinstance(param, str):
                    token = param
            purchase = self.purchases.get(token)
            result_mock.scalar_one_or_none.return_value = purchase
            return result_mock
        result_mock.scalar_one_or_none.return_value = None
        return result_mock

    def add(self, purchase):
        self.purchases[purchase.purchase_token] = purchase

    async def commit(self):
        pass


@pytest.fixture
def mock_billing_db():
    return InMemoryBillingDB()


@pytest.fixture
def billing_client(mock_billing_db):
    async def override_get_db():
        yield mock_billing_db

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


def test_verify_requires_valid_token(billing_client):
    payload = {
        "player_id": "test_player_1",
        "product_id": "com.naman.mathblitz.theme_cosmic",
        "purchase_token": "   ",
        "package_name": "com.naman.mathblitz"
    }
    res = billing_client.post("/api/billing/google-play/verify", json=payload)
    assert res.status_code == 400
    assert "Invalid purchase_token" in res.json()["detail"]


def test_verify_inactive_unconfigured_release(billing_client):
    payload = {
        "player_id": "player_abc",
        "product_id": "com.naman.mathblitz.theme_cosmic",
        "purchase_token": "token_12345_unique",
        "package_name": "com.naman.mathblitz"
    }
    res = billing_client.post("/api/billing/google-play/verify", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["verified"] is False
    assert data["status"] == "not_configured"
    assert data["product_id"] == "com.naman.mathblitz.theme_cosmic"
    assert data["player_id"] == "player_abc"
    assert "inactive for this release" in data["detail"]


def test_verify_existing_token_idempotent(mock_billing_db, billing_client):
    # Seed an already processed purchase
    existing = GooglePlayPurchase(
        id=1,
        purchase_token="token_already_verified",
        player_id="player_vip",
        product_id="com.naman.mathblitz.theme_cosmic",
        purchase_state="verified",
        acknowledged=True
    )
    mock_billing_db.purchases["token_already_verified"] = existing

    payload = {
        "player_id": "player_vip",
        "product_id": "com.naman.mathblitz.theme_cosmic",
        "purchase_token": "token_already_verified",
        "package_name": "com.naman.mathblitz"
    }
    res = billing_client.post("/api/billing/google-play/verify", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["verified"] is True
    assert data["status"] == "verified"
    assert "already recorded" in data["detail"]


# --- Purchases signed by Google -----------------------------------------------------

@pytest.fixture
def signing_key(monkeypatch):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    monkeypatch.setenv("GOOGLE_PLAY_LICENSE_KEY", base64.b64encode(public).decode())
    return key


def signed_request(key, player="player_1", product="tokens_200", token="token_new", **changes):
    purchase = {"orderId": "GPA.1", "packageName": "com.funganit.app", "productId": product, "purchaseState": 0, "purchaseToken": token, **changes}
    data = json.dumps(purchase)
    signature = key.sign(data.encode(), padding.PKCS1v15(), hashes.SHA1())
    return {"player_id": player, "product_id": product, "purchase_token": token, "signed_data": data, "signature": base64.b64encode(signature).decode()}


def verify(client, payload):
    res = client.post("/api/billing/google-play/verify", json=payload)
    assert res.status_code == 200
    return res.json()["verified"], res.json()["status"]


def test_status_follows_the_licence_key(billing_client, monkeypatch, signing_key):
    url = "/api/billing/google-play/status"
    assert billing_client.get(url).json() == {"ready": True}
    for broken in ("", "not a key", "AAAA"):
        monkeypatch.setenv("GOOGLE_PLAY_LICENSE_KEY", broken)
        assert billing_client.get(url).json() == {"ready": False}


@pytest.mark.parametrize("product", ["tokens_200", "tokens_500", "starter_pack"])
def test_tokens_go_to_one_player(billing_client, signing_key, product):
    assert verify(billing_client, signed_request(signing_key, product=product)) == (True, "verified")
    assert verify(billing_client, signed_request(signing_key, product=product)) == (True, "verified")
    assert verify(billing_client, signed_request(signing_key, product=product, player="player_2")) == (False, "used")


@pytest.mark.parametrize("product", ["ad_free_2_months", "ad_free_1_year", "parent_report"])
def test_other_purchases_survive_a_reinstall(billing_client, signing_key, product):
    assert verify(billing_client, signed_request(signing_key, product=product)) == (True, "verified")
    assert verify(billing_client, signed_request(signing_key, product=product, player="player_2")) == (True, "verified")


def test_refuses_what_google_did_not_sign(mock_billing_db, billing_client, signing_key):
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    good = signed_request(signing_key)
    refused = [
        signed_request(other),
        {**good, "signature": ""},
        {**good, "signature": "%%%"},
        {**good, "signed_data": good["signed_data"].replace("GPA.1", "GPA.2")},
        {**good, "purchase_token": "another_token"},
        {**good, "product_id": "ad_free_2_months"},
        signed_request(signing_key, packageName="com.other.app"),
        signed_request(signing_key, product="tokens_9999"),
    ]
    for payload in refused:
        assert verify(billing_client, payload) == (False, "invalid")
    assert verify(billing_client, signed_request(signing_key, purchaseState=4)) == (False, "pending")
    assert mock_billing_db.purchases == {}


def test_recorded_token_needs_a_signature_for_another_player(billing_client, signing_key):
    payload = signed_request(signing_key, product="ad_free_2_months")
    assert verify(billing_client, payload) == (True, "verified")
    assert verify(billing_client, {**payload, "player_id": "thief", "signature": ""}) == (False, "invalid")
