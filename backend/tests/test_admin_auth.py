"""Admin routes must refuse callers who have not logged in."""
import pytest
from starlette.testclient import TestClient

from backend.server import admin_sessions, app

PUBLIC_ADMIN_PATHS = {
    "/api/admin/request-otp",
    "/api/admin/verify-otp",
    "/api/admin/set-password",
    "/api/admin/login",
}

PROTECTED_ROUTES = sorted(
    (method, route.path.replace("{question_id}", "missing"))
    for route in app.routes
    if route.path.startswith("/api/admin/") and route.path not in PUBLIC_ADMIN_PATHS
    for method in route.methods
)


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client
    admin_sessions.pop("test-setup", None)
    admin_sessions.pop("test-admin", None)


def test_protected_routes_are_covered():
    assert len(PROTECTED_ROUTES) == 11


@pytest.mark.parametrize("method,path", PROTECTED_ROUTES)
@pytest.mark.parametrize("token", [None, "made-up", "test-setup"])
def test_admin_route_refuses_without_login(client, method, path, token):
    admin_sessions["test-setup"] = "setup"  # A half-finished password reset is not a login
    headers = {"X-Admin-Token": token} if token else {}
    assert client.request(method, path, headers=headers).status_code == 401


def test_admin_route_accepts_logged_in_admin(client):
    admin_sessions["test-admin"] = "admin"
    response = client.get("/api/admin/monetization", headers={"X-Admin-Token": "test-admin"})
    assert response.status_code == 200
