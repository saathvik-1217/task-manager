"""Shared test fixtures. Tests use a fresh in-memory database, never tasks.db."""
import os

# Must be set before the app is imported so the real tasks.db is never touched.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "unit-test-only-secret"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app

# StaticPool keeps one shared connection so the in-memory DB survives across sessions.
test_engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=test_engine, autocommit=False, autoflush=False)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client():
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


def register_and_login(client, email, username, password="Secret123"):
    client.post("/auth/register", json={"email": email, "username": username, "password": password})
    res = client.post("/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def auth_headers(client):
    return register_and_login(client, "alice@example.com", "alice")


@pytest.fixture
def other_headers(client):
    return register_and_login(client, "bob@example.com", "bob")


@pytest.fixture
def make_task(client, auth_headers):
    """Helper to create a task for alice. Returns the created task JSON."""
    def _make(headers=None, **fields):
        body = {"title": "Sample task", **fields}
        res = client.post("/tasks", json=body, headers=headers or auth_headers)
        assert res.status_code == 201, res.text
        return res.json()
    return _make
