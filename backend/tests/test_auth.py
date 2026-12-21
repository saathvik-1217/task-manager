"""Registration, login and token checks."""
from unittest.mock import patch

import pytest
from sqlalchemy.orm import Query

import routers.auth
from auth import create_access_token

NEW_USER = {"email": "new@example.com", "username": "newuser", "password": "Secret123"}


def test_register_success(client):
    res = client.post("/auth/register", json=NEW_USER)
    assert res.status_code == 201
    body = res.json()
    assert body["email"] == "new@example.com"
    assert body["username"] == "newuser"


def test_register_duplicate_email(client):
    client.post("/auth/register", json=NEW_USER)
    res = client.post("/auth/register", json={**NEW_USER, "username": "other"})
    assert res.status_code == 409
    assert "Email" in res.json()["detail"]


def test_register_duplicate_email_is_case_insensitive(client):
    client.post("/auth/register", json=NEW_USER)
    res = client.post("/auth/register", json={**NEW_USER, "email": "NEW@example.com", "username": "x_y"})
    assert res.status_code == 409


def test_register_duplicate_username(client):
    client.post("/auth/register", json=NEW_USER)
    res = client.post("/auth/register", json={**NEW_USER, "email": "other@example.com"})
    assert res.status_code == 409
    assert "Username" in res.json()["detail"]


def test_register_weak_password_too_short(client):
    res = client.post("/auth/register", json={**NEW_USER, "password": "a1"})
    assert res.status_code == 422


def test_register_weak_password_no_digit(client):
    res = client.post("/auth/register", json={**NEW_USER, "password": "onlyletters"})
    assert res.status_code == 422


def test_register_invalid_email(client):
    res = client.post("/auth/register", json={**NEW_USER, "email": "not-an-email"})
    assert res.status_code == 422


def test_register_invalid_username(client):
    res = client.post("/auth/register", json={**NEW_USER, "username": "bad name!"})
    assert res.status_code == 422


def test_login_success(client):
    client.post("/auth/register", json=NEW_USER)
    res = client.post("/auth/login", json={"email": NEW_USER["email"], "password": NEW_USER["password"]})
    assert res.status_code == 200
    body = res.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["username"] == "newuser"


def test_login_wrong_password(client):
    client.post("/auth/register", json=NEW_USER)
    res = client.post("/auth/login", json={"email": NEW_USER["email"], "password": "Wrong1234"})
    assert res.status_code == 401


def test_login_unknown_user(client):
    res = client.post("/auth/login", json={"email": "ghost@example.com", "password": "Secret123"})
    assert res.status_code == 401


def test_password_hash_never_returned(client):
    reg = client.post("/auth/register", json=NEW_USER)
    login = client.post("/auth/login", json={"email": NEW_USER["email"], "password": NEW_USER["password"]})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    me = client.get("/auth/me", headers=headers)
    for text in (reg.text, login.text, me.text):
        assert "password" not in text.lower()
        assert "$2b$" not in text  # bcrypt hash prefix


def test_me_returns_current_user(client, auth_headers):
    res = client.get("/auth/me", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["username"] == "alice"


def test_token_required(client):
    assert client.get("/tasks").status_code == 401
    assert client.get("/auth/me").status_code == 401


def test_invalid_token(client):
    res = client.get("/tasks", headers={"Authorization": "Bearer not.a.real.token"})
    assert res.status_code == 401


def test_expired_token(client, auth_headers):
    me = client.get("/auth/me", headers=auth_headers).json()
    expired = create_access_token(me["id"], expires_minutes=-1)
    res = client.get("/tasks", headers={"Authorization": f"Bearer {expired}"})
    assert res.status_code == 401


def test_token_for_deleted_user(client):
    token = create_access_token(9999)
    res = client.get("/tasks", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401


def test_register_duplicate_username_is_case_insensitive(client):
    client.post("/auth/register", json=NEW_USER)
    res = client.post("/auth/register", json={**NEW_USER, "email": "other@example.com", "username": "NewUser"})
    assert res.status_code == 409


def test_register_race_returns_409(client):
    client.post("/auth/register", json=NEW_USER)
    # Both requests passed the "already exists" checks before either one saved.
    with patch.object(Query, "first", return_value=None):
        res = client.post("/auth/register", json=NEW_USER)
    assert res.status_code == 409


@pytest.mark.parametrize("password", ["x" * 5000, "Secret\x00123"])
def test_login_with_unusable_password_is_401(client, password):
    client.post("/auth/register", json=NEW_USER)
    for email in (NEW_USER["email"], "ghost@example.com"):
        assert client.post("/auth/login", json={"email": email, "password": password}).status_code == 401


def test_login_checks_a_hash_even_for_unknown_email(client):
    with patch.object(routers.auth, "verify_password", return_value=True) as verify:
        res = client.post("/auth/login", json={"email": "ghost@example.com", "password": "Secret123"})
    assert res.status_code == 401
    verify.assert_called_once_with("Secret123", routers.auth.DUMMY_HASH)
