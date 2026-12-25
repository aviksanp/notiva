"""Pydantic request and response schemas for the Notiva API."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserRegisterRequest(BaseModel):
    """Validated payload for new user registration."""

    email: EmailStr
    username: str = Field(
        min_length=3,
        max_length=50,
        pattern=r"^[a-zA-Z0-9_.-]+$",
    )
    full_name: str | None = Field(default=None, max_length=120)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("username")
    @classmethod
    def strip_username(cls, value: str) -> str:
        return value.strip()

    @field_validator("password")
    @classmethod
    def validate_password_bytes(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        if not value.strip():
            raise ValueError("Password cannot be blank")
        return value


class UserResponse(BaseModel):
    """Public user representation returned by the API (never includes password)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    username: str
    full_name: str | None
    is_active: bool
    created_at: datetime


class UserLoginRequest(BaseModel):
    """Validated payload for user login."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class TokenResponse(BaseModel):
    """JWT access token response returned on successful login."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int


class CommunityUpdateRequest(BaseModel):
    """Payload for updating community metadata by an admin or owner."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    is_private: bool | None = None


class CommunityResponse(BaseModel):
    """Public community representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str | None
    is_private: bool
    created_by_id: int | None
    created_at: datetime


class MembershipResponse(BaseModel):
    """Community membership representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    community_id: int
    role: str
    joined_at: datetime


class UserMembershipResponse(BaseModel):
    """Community membership with embedded community details for the signed-in user."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    community_id: int
    role: str
    joined_at: datetime
    community: CommunityResponse


class AnnouncementAuthorResponse(BaseModel):
    """Public author summary embedded in announcement responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    full_name: str | None


class AnnouncementCreateRequest(BaseModel):
    """Payload for creating a community announcement."""

    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1)
    is_pinned: bool = False
    publish: bool = False


class AnnouncementUpdateRequest(BaseModel):
    """Payload for editing an existing community announcement."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    body: str | None = Field(default=None, min_length=1)
    is_pinned: bool | None = None


class AnnouncementResponse(BaseModel):
    """Community-scoped announcement response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    community_id: int
    author_id: int | None
    title: str
    body: str
    status: str
    is_pinned: bool
    published_at: datetime | None
    archived_at: datetime | None
    created_at: datetime
    updated_at: datetime
    author: AnnouncementAuthorResponse | None = None


class EventCreateRequest(BaseModel):
    """Payload for creating a community event."""

    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    location: str | None = Field(default=None, max_length=255)
    starts_at: datetime
    ends_at: datetime | None = None
    capacity: int | None = Field(default=None, ge=1)


class EventUpdateRequest(BaseModel):
    """Payload for updating a community event."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    location: str | None = Field(default=None, max_length=255)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    capacity: int | None = Field(default=None, ge=1)


class EventResponse(BaseModel):
    """Community-scoped event response with current user's registration status."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    community_id: int
    created_by_id: int | None
    title: str
    description: str | None
    location: str | None
    starts_at: datetime
    ends_at: datetime | None
    capacity: int | None
    is_cancelled: bool = False
    cancelled_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    registration_status: str | None = None
    registered_count: int = 0


class EventRegistrationResponse(BaseModel):
    """Event registration status response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    user_id: int
    status: str
    registered_at: datetime


class EventAttendeeResponse(BaseModel):
    """Attendee entry returned to event organizers."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    user_id: int
    status: str
    registered_at: datetime
    user: AnnouncementAuthorResponse


class ResidentDirectoryEntry(BaseModel):
    """Privacy-filtered resident profile exposed in a community directory."""

    user_id: int
    username: str
    full_name: str | None
    role: str
    joined_at: datetime


class ResidentDirectoryPage(BaseModel):
    """Paginated community resident directory response."""

    items: list[ResidentDirectoryEntry]
    total: int
    limit: int
    offset: int


class IssueCreateRequest(BaseModel):
    """Payload for a resident reporting a new issue."""

    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    category: str | None = Field(default=None, max_length=80)
    priority: Literal["low", "medium", "high"] = "medium"


class IssueStatusHistoryResponse(BaseModel):
    """Single status transition entry in an issue's audit trail."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    issue_id: int
    changed_by_id: int | None
    from_status: str | None
    to_status: str
    note: str | None
    created_at: datetime
    changed_by: AnnouncementAuthorResponse | None = None


class IssueAssignRequest(BaseModel):
    """Payload for assigning or unassigning an issue."""

    assigned_to_id: int | None = None


class IssueStatusUpdateRequest(BaseModel):
    """Payload for updating an issue's status with an optional audit note."""

    status: Literal["open", "in_progress", "resolved", "closed"]
    note: str | None = Field(default=None, max_length=500)


class IssueResponse(BaseModel):
    """Resident-reported issue with traceable status history."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    community_id: int
    reporter_id: int | None
    assigned_to_id: int | None = None
    title: str
    description: str
    category: str | None
    priority: str
    status: str
    created_at: datetime
    updated_at: datetime
    reporter: AnnouncementAuthorResponse | None = None
    assignee: AnnouncementAuthorResponse | None = None
    status_history: list[IssueStatusHistoryResponse] = []


class TaskCreateRequest(BaseModel):
    """Payload for creating a community task."""

    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    priority: Literal["low", "medium", "high"] = "medium"
    due_at: datetime | None = None
    assigned_to_id: int | None = None
    issue_id: int | None = None


class TaskUpdateRequest(BaseModel):
    """Payload for editing community task metadata."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    priority: Literal["low", "medium", "high"] | None = None
    due_at: datetime | None = None


class TaskAssignRequest(BaseModel):
    """Payload for assigning or unassigning a task."""

    assigned_to_id: int | None = None


class TaskStatusUpdateRequest(BaseModel):
    """Payload for updating a task's workflow status."""

    status: Literal["todo", "in_progress", "done", "cancelled"]


class TaskResponse(BaseModel):
    """Community-scoped task response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    community_id: int
    created_by_id: int | None
    assigned_to_id: int | None
    issue_id: int | None
    title: str
    description: str | None
    status: str
    priority: str
    due_at: datetime | None
    created_at: datetime
    updated_at: datetime
    creator: AnnouncementAuthorResponse | None = None
    assignee: AnnouncementAuthorResponse | None = None


class DeviceTokenRegisterRequest(BaseModel):
    """Payload for registering a mobile device push token."""

    token: str = Field(min_length=1, max_length=255)
    platform: Literal["android", "ios"]


class DeviceTokenResponse(BaseModel):
    """Registered device token response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    token: str
    platform: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class NotificationResponse(BaseModel):
    """In-app notification response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    community_id: int | None
    type: str
    title: str
    body: str
    is_read: bool
    read_at: datetime | None
    created_at: datetime


class NotificationsReadAllResponse(BaseModel):
    """Summary returned when marking all notifications as read."""

    updated: int


class UserProfileUpdateRequest(BaseModel):
    """Permitted profile fields a signed-in user may update."""

    username: str | None = Field(
        default=None,
        min_length=3,
        max_length=50,
        pattern=r"^[a-zA-Z0-9_.-]+$",
    )
    full_name: str | None = Field(default=None, max_length=120)

    @field_validator("username")
    @classmethod
    def strip_username(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class NotificationPreferenceUpdateRequest(BaseModel):
    """Payload for updating a user's notification preferences."""

    push_enabled: bool | None = None
    announcements_enabled: bool | None = None
    events_enabled: bool | None = None
    issues_enabled: bool | None = None
    tasks_enabled: bool | None = None


class NotificationPreferenceResponse(BaseModel):
    """Persisted notification preferences for the signed-in user."""

    model_config = ConfigDict(from_attributes=True)

    push_enabled: bool
    announcements_enabled: bool
    events_enabled: bool
    issues_enabled: bool
    tasks_enabled: bool
    updated_at: datetime | None = None
