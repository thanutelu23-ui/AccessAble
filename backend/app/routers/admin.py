from datetime import datetime, timezone
from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import IssueReport, Place, User
from app.routers.auth import get_current_admin
from app.routers.places import serialize_place
from app.routers.reports import serialize_report
from app.schemas import (
    AdminIssueReportResponse,
    IssueReportResponse,
    PlaceManagementRequest,
    PlaceResponse,
    ReportReviewRequest,
    ReportStatus,
)

router = APIRouter(prefix="/api/v1/admin", tags=["administrator"])


def _admin_report(report: IssueReport, user: User) -> AdminIssueReportResponse:
    return AdminIssueReportResponse(
        **serialize_report(report).model_dump(),
        reporter_name=user.full_name,
        reporter_email=user.email,
    )


def _place_values(payload: PlaceManagementRequest) -> dict:
    values = payload.model_dump()
    values["category"] = payload.category.value
    values["facilities"] = dict(payload.facilities)
    return values


@router.get("/reports", response_model=list[AdminIssueReportResponse])
def list_reports(
    current_admin: Annotated[User, Depends(get_current_admin)],
    db: Annotated[Session, Depends(get_db)],
    report_status: Annotated[ReportStatus | None, Query(alias="status")] = None,
) -> list[AdminIssueReportResponse]:
    statement = (
        select(IssueReport, User)
        .join(User, User.id == IssueReport.user_id)
        .order_by(IssueReport.created_at.desc(), IssueReport.id.desc())
    )
    if report_status:
        statement = statement.where(IssueReport.status == report_status.value)
    rows = db.execute(statement).all()
    return [_admin_report(report, user) for report, user in rows]


@router.patch(
    "/reports/{report_id}",
    response_model=AdminIssueReportResponse,
)
def review_report(
    report_id: int,
    payload: ReportReviewRequest,
    current_admin: Annotated[User, Depends(get_current_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> AdminIssueReportResponse:
    report = db.get(IssueReport, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found.")
    report.status = payload.status.value
    report.admin_comment = payload.comment or None
    if payload.facility_key is not None and payload.facility_available is not None:
        place = db.get(Place, report.place_id) if report.place_id is not None else None
        if place is None:
            raise HTTPException(
                status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
                detail="Link this report to a place before applying a facility update.",
            )
        place.facilities = {
            **place.facilities,
            payload.facility_key.value: payload.facility_available,
        }
    report.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(report)
    reporter = db.get(User, report.user_id)
    if reporter is None:
        raise HTTPException(status_code=404, detail="Report owner not found.")
    return _admin_report(report, reporter)


@router.post(
    "/places",
    response_model=PlaceResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_place(
    payload: PlaceManagementRequest,
    current_admin: Annotated[User, Depends(get_current_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> PlaceResponse:
    place = Place(**_place_values(payload), is_sample=False)
    db.add(place)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A place with this slug already exists.",
        ) from None
    db.refresh(place)
    return serialize_place(place)


@router.put("/places/{place_id}", response_model=PlaceResponse)
def update_place(
    place_id: int,
    payload: PlaceManagementRequest,
    current_admin: Annotated[User, Depends(get_current_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> PlaceResponse:
    place = db.get(Place, place_id)
    if place is None:
        raise HTTPException(status_code=404, detail="Place not found.")
    for field, value in _place_values(payload).items():
        setattr(place, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A place with this slug already exists.",
        ) from None
    db.refresh(place)
    return serialize_place(place)
