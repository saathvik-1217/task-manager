"""Unit tests for password and token helpers (no HTTP, no real database)."""
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from jose import jwt

import auth


def bearer(token):
    return HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)


def test_hash_is_not_plain_text_and_is_salted():
    first, second = auth.hash_password("Secret123"), auth.hash_password("Secret123")
    assert first != "Secret123"
    assert first != second


def test_verify_password():
    hashed = auth.hash_password("Secret123")
    assert auth.verify_password("Secret123", hashed)
    assert not auth.verify_password("secret123", hashed)


def test_token_contains_user_id_and_future_expiry():
    payload = jwt.decode(auth.create_access_token(42), auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
    assert payload["sub"] == "42"
    assert payload["exp"] > datetime.now(timezone.utc).timestamp()


def test_current_user_is_loaded_from_token():
    db = MagicMock()
    user = auth.get_current_user(bearer(auth.create_access_token(7)), db)
    assert user is db.get.return_value
    assert db.get.call_args.args[1] == 7


@pytest.mark.parametrize("token", [
    "garbage",
    jwt.encode({"sub": "1"}, "a-different-secret", algorithm="HS256"),
    jwt.encode({"name": "no-sub"}, auth.SECRET_KEY, algorithm="HS256"),
    auth.create_access_token(1, expires_minutes=-1),
])
def test_bad_tokens_are_rejected(token):
    with pytest.raises(HTTPException) as error:
        auth.get_current_user(bearer(token), MagicMock())
    assert error.value.status_code == 401


@pytest.mark.parametrize("key", ["", "change-me"])
def test_app_refuses_to_start_without_a_real_secret_key(key):
    result = subprocess.run(
        [sys.executable, "-c", "import auth"],
        cwd=Path(auth.__file__).parent, env={**os.environ, "SECRET_KEY": key}, capture_output=True, text=True,
    )
    assert result.returncode != 0
    assert "Set SECRET_KEY" in result.stderr
