from sqlalchemy import create_engine, text
from sqlalchemy import inspect
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool
from starlette.testclient import TestClient

from app.migrations import initialize_database
from app.models import User


def register_user(client: TestClient) -> str:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Asha Rao",
            "email": "preferences@example.com",
            "password": "safer-password-123",
        },
    )
    assert response.status_code == 201
    return response.json()["access_token"]


def test_preferences_are_saved_and_require_authentication(client: TestClient) -> None:
    unauthenticated = client.get("/api/v1/profile/preferences")
    token = register_user(client)
    headers = {"Authorization": f"Bearer {token}"}

    defaults = client.get("/api/v1/profile/preferences", headers=headers)
    updated = client.put(
        "/api/v1/profile/preferences",
        headers=headers,
        json={
            "preferred_language": "te-IN",
            "accessibility_needs": ["wheelchair_ramp", "elevator", "elevator"],
        },
    )
    persisted = client.get("/api/v1/profile/preferences", headers=headers)

    assert unauthenticated.status_code == 401
    assert defaults.status_code == 200
    assert defaults.json() == {"preferred_language": "en-IN", "accessibility_needs": []}
    assert updated.status_code == 200
    assert updated.json() == {
        "preferred_language": "te-IN",
        "accessibility_needs": ["wheelchair_ramp", "elevator"],
    }
    assert persisted.json() == updated.json()


def test_place_samples_are_labeled_and_scoring_weights_sum_to_100(client: TestClient) -> None:
    places = client.get("/api/v1/places")
    weights = client.get("/api/v1/scoring/weights")

    assert places.status_code == 200
    assert {place["city"] for place in places.json()} == {
        "Hyderabad",
        "Visakhapatnam",
        "Vijayawada",
        "Kakinada",
    }
    assert all(place["is_sample"] for place in places.json())
    assert all(place["verification_status"] == "unverified" for place in places.json())
    assert {place["category"] for place in places.json()} == {
        "hospital",
        "railway_station",
        "shopping_mall",
        "airport",
        "government_building",
    }
    assert all(
        place["latitude"] is not None and place["longitude"] is not None
        for place in places.json()
    )
    assert all(len(place["score_breakdown"]) == 8 for place in places.json())
    assert weights.json()["total_points"] == 100
    assert sum(item["weight"] for item in weights.json()["facilities"]) == 100
    assert places.json()[0]["accessibility_score"] == sum(
        item["points"] for item in places.json()[0]["score_breakdown"]
    )


def test_place_list_supports_city_and_category_filters(client: TestClient) -> None:
    by_city = client.get("/api/v1/places", params={"city": "Kakinada"})
    by_category = client.get(
        "/api/v1/places",
        params={"category": "railway_station"},
    )

    assert len(by_city.json()) == 1
    assert by_city.json()[0]["city"] == "Kakinada"
    assert len(by_category.json()) == 1
    assert by_category.json()[0]["city"] == "Visakhapatnam"

    by_search = client.get("/api/v1/places", params={"q": "airport"})
    assert len(by_search.json()) == 1
    assert by_search.json()[0]["category"] == "airport"


def test_existing_phase_two_user_table_is_upgraded_without_losing_rows() -> None:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE users ("
                "id INTEGER PRIMARY KEY, "
                "email VARCHAR(254) NOT NULL UNIQUE, "
                "full_name VARCHAR(120) NOT NULL, "
                "password_hash VARCHAR(512) NOT NULL, "
                "created_at DATETIME NOT NULL)"
            )
        )
        connection.execute(
            text(
                "CREATE TABLE places ("
                "id INTEGER PRIMARY KEY, "
                "slug VARCHAR(100) NOT NULL UNIQUE, "
                "name VARCHAR(160) NOT NULL, "
                "category VARCHAR(32) NOT NULL, "
                "city VARCHAR(100) NOT NULL, "
                "state VARCHAR(100) NOT NULL, "
                "address VARCHAR(240) NOT NULL, "
                "description VARCHAR(500) NOT NULL, "
                "facilities JSON NOT NULL, "
                "verification_status VARCHAR(20) NOT NULL, "
                "is_sample BOOLEAN NOT NULL)"
            )
        )
        connection.execute(
            text(
                "CREATE TABLE issue_reports ("
                "id INTEGER PRIMARY KEY, "
                "user_id INTEGER NOT NULL REFERENCES users(id), "
                "issue_type VARCHAR(40) NOT NULL, "
                "description TEXT NOT NULL, "
                "city VARCHAR(100), "
                "location_text VARCHAR(240), "
                "latitude FLOAT, "
                "longitude FLOAT, "
                "photo_filename VARCHAR(80), "
                "photo_content_type VARCHAR(40), "
                "status VARCHAR(20) NOT NULL DEFAULT 'pending', "
                "admin_comment TEXT, "
                "created_at DATETIME NOT NULL, "
                "updated_at DATETIME NOT NULL)"
            )
        )
        connection.execute(
            text(
                "INSERT INTO users (id, email, full_name, password_hash, created_at) "
                "VALUES (1, 'old@example.com', 'Existing User', 'hash', "
                "'2026-01-01 00:00:00')"
            )
        )

    initialize_database(engine)
    place_columns = {
        column["name"] for column in inspect(engine).get_columns("places")
    }
    report_columns = {
        column["name"] for column in inspect(engine).get_columns("issue_reports")
    }
    assert {"latitude", "longitude"}.issubset(place_columns)
    assert "place_id" in report_columns
    session_factory = sessionmaker(bind=engine)
    with Session(engine) as session:
        existing_user = session.get(User, 1)
        assert existing_user is not None
        assert existing_user.email == "old@example.com"
        assert existing_user.preferred_language == "en-IN"
        assert existing_user.accessibility_needs == []
        assert existing_user.role == "user"
    with session_factory() as session:
        assert session.query(User).count() == 1
    engine.dispose()
