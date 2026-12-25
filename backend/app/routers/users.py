"""Profile, membership, and notification preference endpoints for the signed-in user."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import get_current_active_user
from app.models import Membership, NotificationPreference, User
from app.schemas import (
    NotificationPreferenceResponse,
    NotificationPreferenceUpdateRequest,
    UserMembershipResponse,
    UserProfileUpdateRequest,
    UserResponse,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the signed-in user's profile",
)
def read_own_profile(
    current_user: User = Depends(get_current_active_user),
) -> User:
    """Return the authenticated active user's profile."""
    return current_user


@router.patch(
    "/me",
    response_model=UserResponse,
    summary="Update permitted profile fields for the signed-in user",
)
def update_own_profile(
    payload: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> User:
    """Update username and/or full_name with uniqueness validation."""
    if payload.username is not None and payload.username != current_user.username:
        existing = db.scalar(
            select(User).where(
                User.username == payload.username,
                User.id != current_user.id,
            )
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Username already taken",
            )
        current_user.username = payload.username

    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip() or None

    db.commit()
    db.refresh(current_user)
    return current_user


@router.get(
    "/me/memberships",
    response_model=list[UserMembershipResponse],
    summary="List the signed-in user's community memberships",
)
def list_own_memberships(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> list[Membership]:
    """Return only the community memberships belonging to the signed-in user."""
    stmt = (
        select(Membership)
        .options(selectinload(Membership.community))
        .where(Membership.user_id == current_user.id)
        .order_by(Membership.joined_at.asc(), Membership.id.asc())
    )
    return list(db.scalars(stmt).all())


def _get_or_create_preferences(
    db: Session, user_id: int
) -> NotificationPreference:
    prefs = db.scalar(
        select(NotificationPreference).where(
            NotificationPreference.user_id == user_id
        )
    )
    if prefs is None:
        prefs = NotificationPreference(user_id=user_id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.get(
    "/me/notification-preferences",
    response_model=NotificationPreferenceResponse,
    summary="Get the signed-in user's notification preferences",
)
def get_my_notification_preferences(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> NotificationPreference:
    """Return persisted notification preferences for the signed-in user."""
    return _get_or_create_preferences(db, current_user.id)


@router.put(
    "/me/notification-preferences",
    response_model=NotificationPreferenceResponse,
    summary="Update the signed-in user's notification preferences",
)
def update_my_notification_preferences(
    payload: NotificationPreferenceUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> NotificationPreference:
    """Update notification delivery preferences for the signed-in user."""
    prefs = _get_or_create_preferences(db, current_user.id)
    for field in (
        "push_enabled",
        "announcements_enabled",
        "events_enabled",
        "issues_enabled",
        "tasks_enabled",
    ):
        value = getattr(payload, field)
        if value is not None:
            setattr(prefs, field, value)

    db.commit()
    db.refresh(prefs)
    return prefs
