def test_health(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_login_rejects_bad_password(client):
    response = client.post("/api/v1/auth/login", json={"username": "alice", "password": "wrong"})
    assert response.status_code == 401


def test_search_returns_matching_user(client):
    response = client.get("/api/v1/users/search", params={"query": "ali"})
    assert response.status_code == 200
    usernames = [row["username"] for row in response.json()["results"]]
    assert usernames == ["alice"]


def test_search_with_empty_query_lists_all_users(client):
    response = client.get("/api/v1/users/search")
    assert response.status_code == 200
    usernames = {row["username"] for row in response.json()["results"]}
    assert usernames == {"alice", "bob", "carol", "admin"}


def test_document_requires_auth(client):
    response = client.get("/api/v1/documents/1")
    assert response.status_code == 401


def test_owner_can_read_own_document(client, alice_token):
    response = client.get("/api/v1/documents/1", headers={"Authorization": f"Bearer {alice_token}"})
    assert response.status_code == 200
    assert response.json()["title"] == "Q3 platform roadmap"


def test_report_download_serves_the_public_roadmap(client):
    response = client.get("/api/v1/reports/download", params={"name": "roadmap.txt"})
    assert response.status_code == 200
    assert "roadmap" in response.text.lower()


def test_report_download_unknown_name_is_404(client):
    response = client.get("/api/v1/reports/download", params={"name": "does-not-exist.txt"})
    assert response.status_code == 404


def test_public_document_readable_by_any_signed_in_user(client, bob_token):
    response = client.get("/api/v1/documents/1", headers={"Authorization": f"Bearer {bob_token}"})
    assert response.status_code == 200
    assert response.json()["title"] == "Q3 platform roadmap"
