from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class LanguageCode(str, Enum):
    TELUGU = "te-IN"
    HINDI = "hi-IN"
    ENGLISH_INDIA = "en-IN"


class FacilityKey(str, Enum):
    ACCESSIBLE_ENTRANCE = "accessible_entrance"
    WHEELCHAIR_RAMP = "wheelchair_ramp"
    ELEVATOR = "elevator"
    ACCESSIBLE_WASHROOM = "accessible_washroom"
    OBSTACLE_FREE_PATHWAY = "obstacle_free_pathway"
    ACCESSIBLE_PARKING = "accessible_parking"
    TACTILE_PATH = "tactile_path"
    VISUAL_ASSISTANCE = "visual_assistance"


class PlaceCategory(str, Enum):
    HOSPITAL = "hospital"
    RAILWAY_STATION = "railway_station"
    SHOPPING_MALL = "shopping_mall"
    AIRPORT = "airport"
    GOVERNMENT_BUILDING = "government_building"


class IssueType(str, Enum):
    DAMAGED_RAMP = "damaged_ramp"
    BLOCKED_FOOTPATH = "blocked_footpath"
    BROKEN_ELEVATOR = "broken_elevator"
    INACCESSIBLE_ENTRANCE = "inaccessible_entrance"
    MISSING_FACILITY = "missing_facility"
    OTHER = "other"


class ReportStatus(str, Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name", mode="before")
    @classmethod
    def trim_full_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: Literal["user", "admin"]
    preferred_language: LanguageCode
    accessibility_needs: list[FacilityKey]
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class PreferencesRequest(BaseModel):
    preferred_language: LanguageCode = LanguageCode.ENGLISH_INDIA
    accessibility_needs: list[FacilityKey] = Field(default_factory=list, max_length=8)

    @field_validator("accessibility_needs")
    @classmethod
    def remove_duplicate_needs(cls, value: list[FacilityKey]) -> list[FacilityKey]:
        return list(dict.fromkeys(value))


class PreferencesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    preferred_language: LanguageCode
    accessibility_needs: list[FacilityKey]


class FacilityScore(BaseModel):
    key: FacilityKey
    label: str
    weight: int
    available: bool
    points: int
    verification_status: str


class PlaceResponse(BaseModel):
    id: int
    slug: str
    name: str
    category: PlaceCategory
    city: str
    state: str
    address: str
    description: str
    latitude: float | None
    longitude: float | None
    is_sample: bool
    verification_status: str
    accessibility_score: int
    score_breakdown: list[FacilityScore]
    available_facilities: list[FacilityKey]
    missing_facilities: list[FacilityKey]


class ScoreWeightsResponse(BaseModel):
    total_points: int
    methodology: str
    facilities: list[dict[str, str | int]]


class ConversationTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=1000)
    place_ids: list[int] = Field(default_factory=list, max_length=3)


class AssistantQueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    language: LanguageCode | None = None
    conversation_context: list[ConversationTurn] = Field(
        default_factory=list,
        max_length=10,
    )

    @field_validator("query")
    @classmethod
    def reject_blank_query(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Please enter or say a request.")
        return value.strip()


class AssistantIntent(BaseModel):
    intent: Literal["search", "facility_question", "highest_score", "clarification"]
    category: PlaceCategory | None
    required_facilities: list[FacilityKey] = Field(default_factory=list)
    facility_key: FacilityKey | None = None


class AssistantResponse(BaseModel):
    mode: Literal["gemini", "sample_fallback"]
    assistant_text: str
    notice: str | None = None
    needs_clarification: bool = False
    language: LanguageCode
    recommended_places: list[PlaceResponse] = Field(default_factory=list, max_length=3)


class PlaceManagementRequest(BaseModel):
    slug: str = Field(min_length=3, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    name: str = Field(min_length=2, max_length=160)
    category: PlaceCategory
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    address: str = Field(min_length=3, max_length=240)
    description: str = Field(min_length=10, max_length=500)
    facilities: dict[str, bool]
    verification_status: Literal["unverified", "verified"] = "unverified"
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    @field_validator("slug", "name", "city", "state", "address", "description")
    @classmethod
    def trim_place_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("facilities")
    @classmethod
    def require_all_facilities(cls, value: dict[str, bool]) -> dict[str, bool]:
        required = {facility.value for facility in FacilityKey}
        if set(value) != required:
            raise ValueError("Provide an availability value for every accessibility facility.")
        return value

    @model_validator(mode="after")
    def validate_place_fields(self) -> "PlaceManagementRequest":
        minimum_lengths = {
            "slug": 3,
            "name": 2,
            "city": 2,
            "state": 2,
            "address": 3,
            "description": 10,
        }
        if any(len(getattr(self, field)) < length for field, length in minimum_lengths.items()):
            raise ValueError("Place text fields must not be blank and must meet their minimum lengths.")
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Provide both latitude and longitude, or leave both empty.")
        return self


class IssueReportResponse(BaseModel):
    id: int
    place_id: int | None
    place_name: str | None
    issue_type: IssueType
    description: str
    city: str | None
    location_text: str | None
    latitude: float | None
    longitude: float | None
    has_photo: bool
    status: ReportStatus
    admin_comment: str | None
    created_at: datetime
    updated_at: datetime


class AdminIssueReportResponse(IssueReportResponse):
    reporter_name: str
    reporter_email: EmailStr


class ReportReviewRequest(BaseModel):
    status: ReportStatus
    comment: str | None = Field(default=None, max_length=2000)
    facility_key: FacilityKey | None = None
    facility_available: bool | None = None

    @field_validator("comment")
    @classmethod
    def trim_comment(cls, value: str | None) -> str | None:
        return value.strip() if value else value

    @model_validator(mode="after")
    def validate_facility_change(self) -> "ReportReviewRequest":
        if (self.facility_key is None) != (self.facility_available is None):
            raise ValueError("Choose both a facility and its availability, or neither.")
        if self.facility_key is not None and self.status != ReportStatus.VERIFIED:
            raise ValueError("Facility updates can only be applied when verifying a report.")
        return self
