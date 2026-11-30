from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Place

SAMPLE_PLACES = (
    {
        "slug": "demo-general-hospital-hyderabad",
        "name": "AccessAble Sample General Hospital",
        "category": "hospital",
        "city": "Hyderabad",
        "state": "Telangana",
        "address": "Illustrative sample listing, Hyderabad, Telangana",
        "description": "Fictional demo record for accessibility scoring; not a real facility assessment.",
        "facilities": {
            "accessible_entrance": True,
            "wheelchair_ramp": True,
            "elevator": True,
            "accessible_washroom": True,
            "obstacle_free_pathway": True,
            "accessible_parking": False,
            "tactile_path": False,
            "visual_assistance": True,
        },
        "latitude": 17.3850,
        "longitude": 78.4867,
    },
    {
        "slug": "demo-coastal-station-visakhapatnam",
        "name": "Coastal Railway Station (Sample)",
        "category": "railway_station",
        "city": "Visakhapatnam",
        "state": "Andhra Pradesh",
        "address": "Illustrative sample listing, Visakhapatnam, Andhra Pradesh",
        "description": "Fictional demo record for accessibility scoring; not a real facility assessment.",
        "facilities": {
            "accessible_entrance": True,
            "wheelchair_ramp": False,
            "elevator": True,
            "accessible_washroom": True,
            "obstacle_free_pathway": False,
            "accessible_parking": True,
            "tactile_path": True,
            "visual_assistance": False,
        },
        "latitude": 17.6868,
        "longitude": 83.2185,
    },
    {
        "slug": "demo-inclusive-mall-vijayawada",
        "name": "Inclusive Shopping Centre (Sample)",
        "category": "shopping_mall",
        "city": "Vijayawada",
        "state": "Andhra Pradesh",
        "address": "Illustrative sample listing, Vijayawada, Andhra Pradesh",
        "description": "Fictional demo record for accessibility scoring; not a real facility assessment.",
        "facilities": {
            "accessible_entrance": True,
            "wheelchair_ramp": True,
            "elevator": False,
            "accessible_washroom": True,
            "obstacle_free_pathway": True,
            "accessible_parking": True,
            "tactile_path": False,
            "visual_assistance": False,
        },
        "latitude": 16.5062,
        "longitude": 80.6480,
    },
    {
        "slug": "demo-public-service-centre-kakinada",
        "name": "Public Service Centre (Sample)",
        "category": "government_building",
        "city": "Kakinada",
        "state": "Andhra Pradesh",
        "address": "Illustrative sample listing, Kakinada, Andhra Pradesh",
        "description": "Fictional demo record for accessibility scoring; not a real facility assessment.",
        "facilities": {
            "accessible_entrance": False,
            "wheelchair_ramp": True,
            "elevator": False,
            "accessible_washroom": False,
            "obstacle_free_pathway": True,
            "accessible_parking": True,
            "tactile_path": True,
            "visual_assistance": True,
        },
        "latitude": 16.9891,
        "longitude": 82.2475,
    },
    {
        "slug": "demo-regional-airport-visakhapatnam",
        "name": "AccessAble Sample Regional Airport",
        "category": "airport",
        "city": "Visakhapatnam",
        "state": "Andhra Pradesh",
        "address": "Illustrative sample listing, Visakhapatnam, Andhra Pradesh",
        "description": "Fictional demo record for accessibility scoring; not a real facility assessment.",
        "facilities": {
            "accessible_entrance": True,
            "wheelchair_ramp": True,
            "elevator": True,
            "accessible_washroom": True,
            "obstacle_free_pathway": True,
            "accessible_parking": True,
            "tactile_path": True,
            "visual_assistance": True,
        },
        "latitude": 17.6925,
        "longitude": 83.2081,
    },
)


def seed_sample_places(session: Session) -> None:
    for sample in SAMPLE_PLACES:
        existing = session.scalar(select(Place).where(Place.slug == sample["slug"]))
        if existing is None:
            session.add(Place(**sample, verification_status="unverified", is_sample=True))
        elif existing.is_sample and (
            existing.latitude is None or existing.longitude is None
        ):
            existing.latitude = sample["latitude"]
            existing.longitude = sample["longitude"]
    session.commit()
