from fastapi.testclient import TestClient

from app.scoring import FACILITY_WEIGHTS

TEST_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89"
    b"\x00\x00\x00\x0bIDAT\x08\xd7c\xf8\x0f\x00\x01\x01\x01\x00"
    b"\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82"
)


def register_user(
    client: TestClient,
    email: str,
) -> tuple[str, int]:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Asha Rao",
            "email": email,
            "password": "safer-password-123",
        },
    )
    assert response.status_code == 201
    result = response.json()
    return result["access_token"], result["user"]["id"]


def report_payload() -> dict:
    return {
        "issue_type": "damaged_ramp",
        "description": "The wheelchair ramp surface is broken near the entrance.",
        "city": "Hyderabad",
        "location_text": "North entrance",
        "latitude": "17.38",
        "longitude": "78.48",
    }


def test_reports_require_authentication_and_keep_photos_private(client: TestClient) -> None:
    unauthenticated = client.post(
        "/api/v1/reports",
        data=report_payload(),
        files={"photo": ("ramp.png", TEST_PNG, "image/png")},
    )
    owner_token, _ = register_user(client, "owner@example.com")
    other_token, _ = register_user(client, "other@example.com")
    created = client.post(
        "/api/v1/reports",
        headers={"Authorization": f"Bearer {owner_token}"},
        data=report_payload(),
        files={"photo": ("ramp.png", TEST_PNG, "image/png")},
    )

    assert unauthenticated.status_code == 401
    assert created.status_code == 201
    report = created.json()
    assert report["status"] == "pending"
    assert report["has_photo"] is True
    assert report["latitude"] == 17.38

    owner_photo = client.get(
        f"/api/v1/reports/{report['id']}/photo",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    denied_photo = client.get(
        f"/api/v1/reports/{report['id']}/photo",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    mine = client.get(
        "/api/v1/reports/mine",
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert owner_photo.status_code == 200
    assert owner_photo.content == TEST_PNG
    assert denied_photo.status_code == 403
    assert mine.json() == []


def test_report_rejects_mismatched_images_and_incomplete_coordinates(
    client: TestClient,
) -> None:
    token, _ = register_user(client, "report-validation@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    invalid_image = client.post(
        "/api/v1/reports",
        headers=headers,
        data=report_payload(),
        files={"photo": ("not-a-png.png", b"not an image", "image/png")},
    )
    incomplete_location = client.post(
        "/api/v1/reports",
        headers=headers,
        data={
            **report_payload(),
            "longitude": "",
        },
    )

    assert invalid_image.status_code == 415
    assert incomplete_location.status_code == 422


def test_report_rejects_oversized_photos(client: TestClient) -> None:
    token, _ = register_user(client, "large-photo@example.com")
    response = client.post(
        "/api/v1/reports",
        headers={"Authorization": f"Bearer {token}"},
        data=report_payload(),
        files={
            "photo": (
                "oversized.png",
                b"\x89PNG\r\n\x1a\n" + b"x" * (5 * 1024 * 1024),
                "image/png",
            )
        },
    )

    assert response.status_code == 413


def test_admin_can_review_reports_and_manage_place_facilities(
    client: TestClient,
) -> None:
    client.app.state.admin_emails.add("admin@example.com")
    admin_token, _ = register_user(client, "admin@example.com")
    user_token, _ = register_user(client, "person@example.com")
    headers = {"Authorization": f"Bearer {user_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    hospital = next(
        place
        for place in client.get("/api/v1/places").json()
        if place["category"] == "hospital"
    )
    created_report = client.post(
        "/api/v1/reports",
        headers=headers,
        data={**report_payload(), "place_id": str(hospital["id"])},
    ).json()

    forbidden = client.get("/api/v1/admin/reports", headers=headers)
    review = client.patch(
        f"/api/v1/admin/reports/{created_report['id']}",
        headers=admin_headers,
        json={
            "status": "verified",
            "comment": "Ramp damage confirmed.",
            "facility_key": "wheelchair_ramp",
            "facility_available": False,
        },
    )
    reviewed_list = client.get(
        "/api/v1/admin/reports",
        headers=admin_headers,
        params={"status": "verified"},
    )

    facilities = {facility["key"]: True for facility in FACILITY_WEIGHTS}
    place_payload = {
        "slug": "accessible-demo-clinic",
        "name": "Accessible Demo Clinic",
        "category": "hospital",
        "city": "Hyderabad",
        "state": "Telangana",
        "address": "Example address, Hyderabad",
        "description": "Admin-managed test place with facility data.",
        "facilities": facilities,
        "verification_status": "unverified",
        "latitude": 17.38,
        "longitude": 78.48,
    }
    created_place = client.post(
        "/api/v1/admin/places",
        headers=admin_headers,
        json=place_payload,
    )
    updated_payload = {
        **place_payload,
        "facilities": {**facilities, "wheelchair_ramp": False},
        "verification_status": "verified",
    }
    updated_place = client.put(
        f"/api/v1/admin/places/{created_place.json()['id']}",
        headers=admin_headers,
        json=updated_payload,
    )

    assert forbidden.status_code == 403
    assert client.get(
        "/api/v1/auth/me",
        headers=admin_headers,
    ).json()["role"] == "admin"
    assert review.status_code == 200
    assert review.json()["status"] == "verified"
    assert review.json()["admin_comment"] == "Ramp damage confirmed."
    assert review.json()["place_name"] == hospital["name"]
    assert len(reviewed_list.json()) == 1
    refreshed_hospital = client.get(f"/api/v1/places/{hospital['id']}").json()
    assert refreshed_hospital["accessibility_score"] == hospital["accessibility_score"] - 15
    assert "wheelchair_ramp" in refreshed_hospital["missing_facilities"]
    assert created_place.status_code == 201
    assert created_place.json()["accessibility_score"] == 100
    assert updated_place.status_code == 200
    assert updated_place.json()["accessibility_score"] == 85
    assert updated_place.json()["verification_status"] == "verified"
