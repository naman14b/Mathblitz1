"""FastAPI Router for Google Play In-App Billing verification.

Google signs every purchase with the app's private key. The server checks that signature with
the app's public licence key from Play Console (Monetise > Monetisation setup > Licensing), set
as GOOGLE_PLAY_LICENSE_KEY. Until it is set, nothing is verified and the app doesn't offer purchases.
"""
import base64
import binascii
import json
import os
from typing import Any, Dict, Optional

from cryptography.exceptions import InvalidSignature, UnsupportedAlgorithm
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.serialization import load_der_public_key
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import GooglePlayPurchase, utc_now

router = APIRouter(prefix="/api/billing", tags=["billing"])

PACKAGE_NAME = "com.funganit.app"
# Must match PRODUCTS in frontend/src/game/shopRules.ts and the products in Play Console
PRODUCTS = {
    "ad_free_2_months": "ad_free",
    "ad_free_1_year": "ad_free",
    "tokens_200": "token_pack",
    "tokens_500": "token_pack",
    "starter_pack": "starter_pack",
    "parent_report": "parent_report",
}
# These carry on after a reinstall. Anything with tokens pays out only once.
RESTORABLE = {"ad_free", "parent_report"}
PURCHASED = 0


def load_license_key() -> Optional[rsa.RSAPublicKey]:
    """The app's public key, or None when it is missing or unreadable."""
    encoded = "".join(os.getenv("GOOGLE_PLAY_LICENSE_KEY", "").split())
    if not encoded:
        return None
    try:
        key = load_der_public_key(base64.b64decode(encoded, validate=True))
    except (binascii.Error, ValueError, UnsupportedAlgorithm):
        return None
    return key if isinstance(key, rsa.RSAPublicKey) else None


def read_signed_purchase(key: rsa.RSAPublicKey, signed_data: str, signature: str) -> Optional[Dict[str, Any]]:
    """The purchase, or None unless Google signed exactly this text."""
    try:
        # Google Play signs purchases with SHA1withRSA
        key.verify(base64.b64decode(signature, validate=True), signed_data.encode("utf-8"), padding.PKCS1v15(), hashes.SHA1())
        purchase = json.loads(signed_data)
    except (InvalidSignature, ValueError):
        return None
    return purchase if isinstance(purchase, dict) else None


class GooglePlayVerifyRequest(BaseModel):
    player_id: str = Field(..., max_length=64, description="Player profile ID")
    product_id: str = Field(..., max_length=128, description="Google Play product ID")
    purchase_token: str = Field(..., max_length=512, description="Unique purchase token from Google Play Billing")
    package_name: str = Field(default=PACKAGE_NAME, max_length=128, description="Android application package name")
    order_id: Optional[str] = Field(default=None, max_length=128, description="Google Play order reference")
    signed_data: str = Field(default="", max_length=8192, description="The purchase exactly as Google signed it")
    signature: str = Field(default="", max_length=2048, description="Google's signature of signed_data")


class GooglePlayVerifyResponse(BaseModel):
    verified: bool
    status: str
    product_id: str
    player_id: str
    detail: str


@router.get("/google-play/status")
async def google_play_status() -> Dict[str, bool]:
    """The app only offers purchases when they can be verified."""
    return {"ready": load_license_key() is not None}


@router.post("/google-play/verify", response_model=GooglePlayVerifyResponse)
async def verify_google_play_purchase_endpoint(
    req: GooglePlayVerifyRequest,
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Verifies a Google Play purchase and records its token, so a token pack pays out to one player only.

    The same player can ask again, for example when the first answer got lost on the way.
    """
    token = req.purchase_token.strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid purchase_token: Token is required for verification."
        )

    def answer(state: str, detail: str, verified: bool = False) -> Dict[str, Any]:
        return {"verified": verified, "status": state, "product_id": req.product_id, "player_id": req.player_id, "detail": detail}

    async def find_recorded() -> Optional[GooglePlayPurchase]:
        result = await db.execute(select(GooglePlayPurchase).where(GooglePlayPurchase.purchase_token == token))
        return result.scalar_one_or_none()

    def answer_recorded(existing: GooglePlayPurchase) -> Dict[str, Any]:
        if existing.player_id == req.player_id and existing.product_id == req.product_id:
            return answer(existing.purchase_state, "Purchase token already recorded in system.", existing.purchase_state == "verified")
        # After a reinstall the player has a new ID, and what they paid for still counts
        if existing.product_id == req.product_id and PRODUCTS.get(req.product_id) in RESTORABLE:
            return answer("verified", "Purchase restored.", True)
        return answer("used", "This purchase has already been given to a player.")

    existing = await find_recorded()
    if existing and existing.player_id == req.player_id:
        return answer_recorded(existing)

    key = load_license_key()
    if key is None:
        return answer("not_configured", "Google Play Billing verification is prepared but inactive for this release. Products must first be registered in Google Play Console.")

    purchase = read_signed_purchase(key, req.signed_data, req.signature)
    if (
        purchase is None
        or purchase.get("packageName") != PACKAGE_NAME
        or req.product_id not in PRODUCTS
        or purchase.get("productId") != req.product_id
        or purchase.get("purchaseToken") != token
    ):
        return answer("invalid", "This is not a purchase that Google Play signed for FunGanit.")
    if purchase.get("purchaseState") != PURCHASED:
        return answer("pending", "The payment has not gone through yet.")
    if existing:
        return answer_recorded(existing)

    order_id = purchase.get("orderId")
    db.add(GooglePlayPurchase(
        purchase_token=token,
        player_id=req.player_id,
        product_id=req.product_id,
        order_id=order_id[:128] if isinstance(order_id, str) else None,
        package_name=PACKAGE_NAME,
        purchase_state="verified",
        entitlement_type=PRODUCTS[req.product_id],
        entitlement_id=req.product_id,
        processed_at=utc_now(),
    ))
    try:
        await db.commit()
    except IntegrityError:
        # Another request recorded it a moment ago
        await db.rollback()
        recorded = await find_recorded()
        if recorded is None:
            raise
        return answer_recorded(recorded)
    return answer("verified", "Purchase verified.", True)
