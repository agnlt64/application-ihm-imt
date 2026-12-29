import os
import time

os.environ["JWT_SECRET"] = "secret-de-test-0123456789-0123456789"
os.environ.setdefault("OPENDATA_ENABLED", "false")

import jwt
import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        database = db.get_db()
        database["wheel_states"].delete_many({})
        database["external_cache"].delete_many({})
        database["activities"].delete_many({"source": {"$ne": "local"}})
        yield c
        database["wheel_states"].delete_many({})
        database["external_cache"].delete_many({})
        database["activities"].delete_many({"source": {"$ne": "local"}})


@pytest.fixture
def auth():
    """En-tête Authorization ; `claims` et `secret` permettent de fabriquer un mauvais jeton."""

    def make(secret: str = os.environ["JWT_SECRET"], **claims):
        payload = {"iss": "profil", "sub": "user-1", "exp": int(time.time()) + 60} | claims
        return {"Authorization": f"Bearer {jwt.encode(payload, secret, algorithm='HS256')}"}

    return make


@pytest.fixture
def query(client):
    def run(q: str, headers: dict | None = None, **variables):
        return client.post("/graphql", json={"query": q, "variables": variables}, headers=headers or {})

    return run
