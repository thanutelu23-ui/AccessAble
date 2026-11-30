from pathlib import Path
from http import HTTPStatus
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import IssueReport, User
from app.models import Place
from app.routers.auth import get_current_user
from app.schemas import IssueReportResponse, IssueType

router = APIRouter(prefix="/api/v1/reports", tags=["issue reports"])
MAX_PHOTO_BYTES = 5 * 1024 * 1024
ALLOWED_PHOTO_TYPES = {
    "image/jpeg": (b"\xff\xd8\xff", ".jpg"),
    "image/png": (b"\x89PNG\r\n\x1a\n", ".png"),
    "image/webp": (b"RIFF", ".webp"),
}


def serialize_report(report: IssueReport) -> IssueReportResponse:
    return IssueReportResponse(
        id=report.id,
        place_id=report.place_id,
        place_name=report.place.name if report.place else None,
        issue_type=report.issue_type,
        description=report.description,
        city=report.city,
        location_text=report.location_text,
        latitude=report.latitude,
        longitude=report.longitude,
        has_photo=report.photo_filename is not None,
        status=report.status,
        admin_comment=report.admin_comment,
        created_at=report.created_at,
        updated_at=report.updated_at,
    )


def _validated_photo_type(photo: UploadFile, content: bytes) -> tuple[str, str]:
    content_type = (photo.content_type or "").lower()
    photo_type = ALLOWED_PHOTO_TYPES.get(content_type)
    if photo_type is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Upload a JPEG, PNG, or WebP image.",
        )
    signature, extension = photo_type
    valid_signature = content.startswith(signature)
    if content_type == "image/webp":
        valid_signature = (
            len(content) >= 12
            and content.startswith(signature)
            and content[8:12] == b"WEBP"
        )
    if not valid_signature:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="The uploaded file does not match its declared image type.",
        )
    return content_type, extension


@router.post("", response_model=IssueReportResponse, status_code=status.HTTP_201_CREATED)
async def create_report(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    issue_type: Annotated[IssueType, Form()],
    description: Annotated[str, Form(min_length=10, max_length=3000)],
    place_id: Annotated[int | None, Form()] = None,
    city: Annotated[str | None, Form(max_length=100)] = None,
    location_text: Annotated[str | None, Form(max_length=240)] = None,
    latitude: Annotated[float | None, Form(ge=-90, le=90)] = None,
    longitude: Annotated[float | None, Form(ge=-180, le=180)] = None,
    photo: Annotated[UploadFile | None, File()] = None,
) -> IssueReportResponse:
    clean_description = description.strip()
    if len(clean_description) < 10:
        raise HTTPException(
            status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
            detail="Describe the accessibility issue in at least 10 characters.",
        )
    if (latitude is None) != (longitude is None):
        raise HTTPException(
            status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
            detail="Provide both latitude and longitude, or leave both empty.",
        )
    if place_id is not None and db.get(Place, place_id) is None:
        raise HTTPException(status_code=404, detail="Selected place was not found.")

    photo_filename = None
    photo_content_type = None
    photo_path: Path | None = None
    if photo is not None:
        if photo.size is not None and photo.size > MAX_PHOTO_BYTES:
            raise HTTPException(
                status_code=HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
                detail="Images must be 5 MB or smaller.",
            )
        image_bytes = await photo.read(MAX_PHOTO_BYTES + 1)
        if not image_bytes:
            raise HTTPException(status_code=400, detail="The selected image is empty.")
        if len(image_bytes) > MAX_PHOTO_BYTES:
            raise HTTPException(
                status_code=HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
                detail="Images must be 5 MB or smaller.",
            )
        photo_content_type, extension = _validated_photo_type(photo, image_bytes)
        photo_filename = f"{uuid4().hex}{extension}"
        upload_directory: Path = request.app.state.upload_directory
        upload_directory.mkdir(parents=True, exist_ok=True)
        photo_path = upload_directory / photo_filename
        photo_path.write_bytes(image_bytes)

    report = IssueReport(
        user_id=current_user.id,
        place_id=place_id,
        issue_type=issue_type.value,
        description=clean_description,
        city=city.strip() if city and city.strip() else None,
        location_text=(
            location_text.strip()
            if location_text and location_text.strip()
            else None
        ),
        latitude=latitude,
        longitude=longitude,
        photo_filename=photo_filename,
        photo_content_type=photo_content_type,
        status="pending",
    )
    db.add(report)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        if photo_path is not None:
            photo_path.unlink(missing_ok=True)
        raise
    db.refresh(report)
    return serialize_report(report)


@router.get("/mine", response_model=list[IssueReportResponse])
def list_my_reports(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[IssueReportResponse]:
    reports = db.scalars(
        select(IssueReport)
        .where(IssueReport.user_id == current_user.id)
        .order_by(IssueReport.created_at.desc(), IssueReport.id.desc())
    ).all()
    return [serialize_report(report) for report in reports]


@router.get("/{report_id}/photo")
def read_report_photo(
    report_id: int,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> FileResponse:
    report = db.get(IssueReport, report_id)
    if report is None or report.photo_filename is None:
        raise HTTPException(status_code=404, detail="Report photo not found.")
    is_allowed_admin = (
        current_user.role == "admin"
        and current_user.email.lower() in request.app.state.admin_emails
    )
    if report.user_id != current_user.id and not is_allowed_admin:
        raise HTTPException(status_code=403, detail="You cannot view this report photo.")

    upload_directory: Path = request.app.state.upload_directory
    photo_path = (upload_directory / report.photo_filename).resolve()
    if photo_path.parent != upload_directory.resolve() or not photo_path.is_file():
        raise HTTPException(status_code=404, detail="Report photo not found.")
    return FileResponse(
        photo_path,
        media_type=report.photo_content_type or "application/octet-stream",
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
