from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Place
from app.schemas import PlaceCategory, PlaceResponse, ScoreWeightsResponse
from app.scoring import FACILITY_WEIGHTS, calculate_accessibility_score

router = APIRouter(tags=["places", "accessibility scoring"])


def serialize_place(place: Place) -> PlaceResponse:
    score, breakdown = calculate_accessibility_score(
        place.facilities,
        place.verification_status,
    )
    return PlaceResponse(
        id=place.id,
        slug=place.slug,
        name=place.name,
        category=place.category,
        city=place.city,
        state=place.state,
        address=place.address,
        description=place.description,
        latitude=place.latitude,
        longitude=place.longitude,
        is_sample=place.is_sample,
        verification_status=place.verification_status,
        accessibility_score=score,
        score_breakdown=breakdown,
        available_facilities=[
            item["key"] for item in breakdown if item["available"]
        ],
        missing_facilities=[
            item["key"] for item in breakdown if not item["available"]
        ],
    )


@router.get("/api/v1/places", response_model=list[PlaceResponse])
def list_places(
    db: Annotated[Session, Depends(get_db)],
    city: Annotated[str | None, Query(min_length=2, max_length=100)] = None,
    category: PlaceCategory | None = None,
    q: Annotated[str | None, Query(min_length=2, max_length=100)] = None,
) -> list[PlaceResponse]:
    statement = select(Place)
    if city:
        statement = statement.where(Place.city.ilike(f"%{city.strip()}%"))
    if category:
        statement = statement.where(Place.category == category.value)
    if q:
        search = f"%{q.strip()}%"
        statement = statement.where(
            Place.name.ilike(search)
            | Place.city.ilike(search)
            | Place.state.ilike(search)
            | Place.address.ilike(search)
            | Place.description.ilike(search)
        )
    places = db.scalars(statement.order_by(Place.city, Place.name)).all()
    return [serialize_place(place) for place in places]


@router.get("/api/v1/places/{place_id}", response_model=PlaceResponse)
def read_place(
    place_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> PlaceResponse:
    place = db.get(Place, place_id)
    if place is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Place not found.",
        )
    return serialize_place(place)


@router.get("/api/v1/scoring/weights", response_model=ScoreWeightsResponse)
def read_score_weights() -> ScoreWeightsResponse:
    return ScoreWeightsResponse(
        total_points=sum(item["weight"] for item in FACILITY_WEIGHTS),
        methodology="Add the weight of each available facility. Missing facilities contribute zero points.",
        facilities=list(FACILITY_WEIGHTS),
    )
