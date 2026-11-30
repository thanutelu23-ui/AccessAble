from fastapi.testclient import TestClient


def register_user(client: TestClient, email: str = "person@example.com") -> dict:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Asha Rao",
            "email": email,
            "password": "safer-password-123",
        },
    )
    assert response.status_code == 201
    return response.json()


def test_registration_hashes_password_and_returns_authenticated_user(client: TestClient) -> None:
    result = register_user(client)

    assert result["user"]["email"] == "person@example.com"
    assert result["user"]["full_name"] == "Asha Rao"
    assert result["token_type"] == "bearer"
    assert result["expires_in"] == 3600
    assert "password" not in result["user"]
    assert result["access_token"]

    profile = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {result['access_token']}"},
    )
    assert profile.status_code == 200
    assert profile.json()["id"] == result["user"]["id"]


def test_registration_normalizes_email_and_rejects_duplicate_accounts(client: TestClient) -> None:
    register_user(client, "Person@Example.com")

    duplicate = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Another Person",
            "email": "person@example.com",
            "password": "safer-password-123",
        },
    )

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "An account with this email already exists."


def test_login_rejects_wrong_password_and_accepts_correct_password(client: TestClient) -> None:
    register_user(client)

    rejected = client.post(
        "/api/v1/auth/login",
        json={"email": "person@example.com", "password": "wrong-password"},
    )
    accepted = client.post(
        "/api/v1/auth/login",
        json={"email": "PERSON@example.com", "password": "safer-password-123"},
    )

    assert rejected.status_code == 401
    assert rejected.json()["detail"] == "Invalid email or password."
    assert accepted.status_code == 200
    assert accepted.json()["user"]["email"] == "person@example.com"


def test_password_whitespace_is_preserved(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Asha Rao",
            "email": "spaces@example.com",
            "password": "  padded-password  ",
        },
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "spaces@example.com", "password": "  padded-password  "},
    )

    assert response.status_code == 201
    assert login.status_code == 200


def test_registration_rejects_short_password(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Asha Rao",
            "email": "short-password@example.com",
            "password": "short",
        },
    )

    assert response.status_code == 422


def test_profile_requires_a_valid_bearer_token(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid-token"},
    )

    assert response.status_code == 401
