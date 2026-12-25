"""In-app notification and device token APIs for the signed-in user."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_active_user
from app.models import DeviceToken, Notification, User
from app.schemas import (
    DeviceTokenRegisterRequest,
    DeviceTokenResponse,
    NotificationResponse,
    NotificationsReadAllResponse,
)

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get(
    "",
    response_model=list[NotificationResponse],
    summary="List the signed-in user's notifications",
)
def list_my_notifications(
    unread_only: bool = Query(default=False),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> list[Notification]:
    """Return notifications belonging only to the signed-in user."""
    stmt = select(Notification).where(Notification.user_id == current_user.id)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))
    stmt = stmt.order_by(Notification.created_at.desc(), Notification.id.desc())
    return list(db.scalars(stmt).all())


@router.post(
    "/{notification_id}/read",
    response_model=NotificationResponse,
    summary="Mark a notification as read",
)
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> Notification:
    """Mark one of the signed-in user's notifications as read."""
    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
    )
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    if not notification.is_read:
        notification.is_read = True
        notification.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(notification)

    return notification


@router.post(
    "/read-all",
    response_model=NotificationsReadAllResponse,
    summary="Mark all of the signed-in user's notifications as read",
)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> NotificationsReadAllResponse:
    """Mark all unread notifications for the signed-in user as read."""
    unread = list(
        db.scalars(
            select(Notification).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        ).all()
    )
    now = datetime.now(timezone.utc)
    for item in unread:
        item.is_read = True
        item.read_at = now
    db.commit()
    return NotificationsReadAllResponse(updated=len(unread))


@router.post(
    "/device-tokens",
    response_model=DeviceTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register or refresh a mobile device push token",
)
def register_device_token(
    payload: DeviceTokenRegisterRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> DeviceToken:
    """Register or reassign a device token for the signed-in user."""
    token_value = payload.token.strip()
    existing = db.scalar(
        select(DeviceToken).where(DeviceToken.token == token_value)
    )
    if existing is not None:
        existing.user_id = current_user.id
        existing.platform = payload.platform
        existing.is_active = True
        db.commit()
        db.refresh(existing)
        return existing

    device_token = DeviceToken(
        user_id=current_user.id,
        token=token_value,
        platform=payload.platform,
        is_active=True,
    )
    db.add(device_token)
    db.commit()
    db.refresh(device_token)
    return device_token


@router.delete(
    "/device-tokens/{token}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a registered device token for the signed-in user",
)
def delete_device_token(
    token: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a device token owned by the signed-in user."""
    device_token = db.scalar(
        select(DeviceToken).where(
            DeviceToken.token == token,
            DeviceToken.user_id == current_user.id,
        )
    )
    if device_token is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Device token not found",
        )
    db.delete(device_token)
    db.commit()
