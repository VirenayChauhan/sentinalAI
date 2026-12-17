import os
import tempfile

os.environ["DB_PATH"] = os.path.join(tempfile.mkdtemp(prefix="sentinel-target-"), "test.db")

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def alice_token(client):
    response = client.post("/api/v1/auth/login", json={"username": "alice", "password": "alice-pw"})
    assert response.status_code == 200
    return response.json()["token"]

@pytest.fixture(scope="session")
def bob_token(client):
    response = client.post("/api/v1/auth/login", json={"username": "bob", "password": "bob-pw"})
    assert response.status_code == 200
    return response.json()["token"]
