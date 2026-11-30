from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.routers.auth import get_current_user
from app.schemas import PreferencesRequest, PreferencesResponse

router = APIRouter(prefix="/api/v1/profile/preferences", tags=["preferences"])


@router.get("", response_model=PreferencesResponse)
def read_preferences(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    return current_user


@router.put("", response_model=PreferencesResponse)
def update_preferences(
    payload: PreferencesRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    current_user.preferred_language = payload.preferred_language.value
    current_user.accessibility_needs = [
        facility.value for facility in payload.accessibility_needs
    ]
    db.commit()
    db.refresh(current_user)
    return current_user
