import os
import time

os.environ["JWT_SECRET"] = "secret-de-test-0123456789-0123456789"

import jwt
import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def auth():
    """En-tête Authorization ; `claims` et `secret` permettent de fabriquer un mauvais jeton."""

    def make(secret: str = os.environ["JWT_SECRET"], **claims):
        payload = {"iss": "profil", "sub": "user-1", "exp": int(time.time()) + 60} | claims
        return {"Authorization": f"Bearer {jwt.encode(payload, secret, algorithm='HS256')}"}

    return make
