from fastapi.testclient import TestClient

from app.schemas import AssistantIntent, PlaceCategory


def register_user(client: TestClient) -> str:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Asha Rao",
            "email": "assistant@example.com",
            "password": "safer-password-123",
        },
    )
    assert response.status_code == 201
    return response.json()["access_token"]


def test_assistant_uses_labeled_sample_fallback_for_place_search(client: TestClient) -> None:
    token = register_user(client)

    response = client.post(
        "/api/v1/assistant/query",
        headers={"Authorization": f"Bearer {token}"},
        json={"query": "Find a wheelchair accessible hospital near me"},
    )
    result = response.json()

    assert response.status_code == 200
    assert result["mode"] == "sample_fallback"
    assert result["language"] == "en-IN"
    assert result["recommended_places"]
    assert len(result["recommended_places"]) <= 3
    assert all(place["category"] == "hospital" for place in result["recommended_places"])
    assert all(place["is_sample"] for place in result["recommended_places"])
    assert "Gemini is not configured" in result["notice"]
    assert "not confirmed to be nearby" in result["assistant_text"]


def test_assistant_asks_for_clarification_instead_of_guessing(client: TestClient) -> None:
    token = register_user(client)

    response = client.post(
        "/api/v1/assistant/query",
        headers={"Authorization": f"Bearer {token}"},
        json={"query": "Find somewhere accessible"},
    )
    result = response.json()

    assert response.status_code == 200
    assert result["needs_clarification"] is True
    assert result["recommended_places"] == []
    assert "what kind of place" in result["assistant_text"].lower()


def test_assistant_clarifies_facility_question_without_a_target(client: TestClient) -> None:
    token = register_user(client)

    response = client.post(
        "/api/v1/assistant/query",
        headers={"Authorization": f"Bearer {token}"},
        json={"query": "Does it have an elevator?"},
    ).json()

    assert response["needs_clarification"] is True
    assert response["recommended_places"] == []


def test_assistant_supports_telugu_and_contextual_facility_followup(
    client: TestClient,
) -> None:
    token = register_user(client)
    headers = {"Authorization": f"Bearer {token}"}
    first = client.post(
        "/api/v1/assistant/query",
        headers=headers,
        json={"query": "Find a hospital", "language": "te-IN"},
    ).json()
    place_ids = [place["id"] for place in first["recommended_places"]]
    followup = client.post(
        "/api/v1/assistant/query",
        headers=headers,
        json={
            "query": "Does it have an elevator?",
            "language": "te-IN",
            "conversation_context": [
                {"role": "user", "content": "Find a hospital"},
                {
                    "role": "assistant",
                    "content": first["assistant_text"],
                    "place_ids": place_ids,
                },
            ],
        },
    ).json()

    assert first["language"] == "te-IN"
    assert "నమూనా" in first["assistant_text"]
    assert followup["recommended_places"][0]["id"] in place_ids
    assert "లిఫ్ట్" in followup["assistant_text"]
    assert "ధృవీకరించని" in followup["assistant_text"]


def test_assistant_requires_authentication(client: TestClient) -> None:
    response = client.post(
        "/api/v1/assistant/query",
        json={"query": "Find a hospital"},
    )

    assert response.status_code == 401


def test_gemini_intent_is_used_but_place_facts_still_come_from_database(
    client: TestClient,
    monkeypatch,
) -> None:
    token = register_user(client)
    client.app.state.gemini_api_key = "configured-test-key"

    async def interpret(*args, **kwargs) -> AssistantIntent:
        return AssistantIntent(
            intent="search",
            category=PlaceCategory.HOSPITAL,
            required_facilities=[],
            facility_key=None,
        )

    monkeypatch.setattr("app.routers.assistant.interpret_with_gemini", interpret)
    response = client.post(
        "/api/v1/assistant/query",
        headers={"Authorization": f"Bearer {token}"},
        json={"query": "Please find one"},
    ).json()

    assert response["mode"] == "gemini"
    assert response["recommended_places"]
    assert all(
        place["category"] == "hospital"
        and place["is_sample"]
        and place["verification_status"] == "unverified"
        for place in response["recommended_places"]
    )
