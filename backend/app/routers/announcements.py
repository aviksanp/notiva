"""Community-scoped announcement list, detail, and admin management endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_admin, require_community_member
from app.models import Announcement, AnnouncementStatus, Membership
from app.schemas import (
    AnnouncementCreateRequest,
    AnnouncementResponse,
    AnnouncementUpdateRequest,
)
from app.services.notifications import (
    dispatch_community_notification,
    get_community_member_ids,
)

router = APIRouter(
    prefix="/communities/{community_id}/announcements",
    tags=["Announcements"],
)


def _get_scoped_announcement(
    db: Session, community_id: int, announcement_id: int
) -> Announcement:
    stmt = (
        select(Announcement)
        .options(selectinload(Announcement.author))
        .where(
            Announcement.id == announcement_id,
            Announcement.community_id == community_id,
        )
    )
    announcement = db.scalar(stmt)
    if announcement is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Announcement not found",
        )
    return announcement


@router.get(
    "",
    response_model=list[AnnouncementResponse],
    summary="List announcements for an authorized community",
)
def list_community_announcements(
    community_id: int,
    status_filter: AnnouncementStatus | None = Query(default=None, alias="status"),
    _membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[Announcement]:
    """Return announcements belonging only to the specified community."""
    stmt = (
        select(Announcement)
        .options(selectinload(Announcement.author))
        .where(Announcement.community_id == community_id)
    )
    if status_filter is not None:
        stmt = stmt.where(Announcement.status == status_filter.value)

    stmt = stmt.order_by(
        Announcement.is_pinned.desc(),
        Announcement.created_at.desc(),
        Announcement.id.desc(),
    )
    return list(db.scalars(stmt).all())


@router.get(
    "/{announcement_id}",
    response_model=AnnouncementResponse,
    summary="Get an announcement within an authorized community",
)
def get_community_announcement(
    community_id: int,
    announcement_id: int,
    _membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> Announcement:
    """Return a single announcement if it belongs to the specified community."""
    return _get_scoped_announcement(db, community_id, announcement_id)


@router.post(
    "",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a community announcement (admin or owner only)",
)
def create_community_announcement(
    community_id: int,
    payload: AnnouncementCreateRequest,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Announcement:
    """Create a draft or immediately published announcement."""
    now = datetime.now(timezone.utc)
    announcement = Announcement(
        community_id=community_id,
        author_id=membership.user_id,
        title=payload.title.strip(),
        body=payload.body.strip(),
        is_pinned=payload.is_pinned,
        status=(
            AnnouncementStatus.PUBLISHED.value
            if payload.publish
            else AnnouncementStatus.DRAFT.value
        ),
        published_at=now if payload.publish else None,
    )
    db.add(announcement)
    db.commit()
    if payload.publish:
        recipients = get_community_member_ids(
            db, community_id, exclude_user_id=membership.user_id
        )
        dispatch_community_notification(
            db,
            community_id,
            recipients,
            notification_type="announcement",
            title=f"New Announcement: {announcement.title}",
            body=announcement.body[:160],
            push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
        )
    return _get_scoped_announcement(db, community_id, announcement.id)


@router.patch(
    "/{announcement_id}",
    response_model=AnnouncementResponse,
    summary="Edit a community announcement (admin or owner only)",
)
def update_community_announcement(
    community_id: int,
    announcement_id: int,
    payload: AnnouncementUpdateRequest,
    _membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Announcement:
    """Update title, body, or pin status of a community announcement."""
    announcement = _get_scoped_announcement(db, community_id, announcement_id)
    if payload.title is not None:
        announcement.title = payload.title.strip()
    if payload.body is not None:
        announcement.body = payload.body.strip()
    if payload.is_pinned is not None:
        announcement.is_pinned = payload.is_pinned

    db.commit()
    return _get_scoped_announcement(db, community_id, announcement.id)


@router.post(
    "/{announcement_id}/publish",
    response_model=AnnouncementResponse,
    summary="Publish a community announcement (admin or owner only)",
)
def publish_community_announcement(
    community_id: int,
    announcement_id: int,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Announcement:
    """Transition an announcement to published status."""
    announcement = _get_scoped_announcement(db, community_id, announcement_id)
    announcement.status = AnnouncementStatus.PUBLISHED.value
    announcement.published_at = announcement.published_at or datetime.now(
        timezone.utc
    )
    announcement.archived_at = None
    db.commit()
    recipients = get_community_member_ids(
        db, community_id, exclude_user_id=membership.user_id
    )
    dispatch_community_notification(
        db,
        community_id,
        recipients,
        notification_type="announcement",
        title=f"New Announcement: {announcement.title}",
        body=announcement.body[:160],
        push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
    )
    return _get_scoped_announcement(db, community_id, announcement.id)


@router.post(
    "/{announcement_id}/archive",
    response_model=AnnouncementResponse,
    summary="Archive a community announcement (admin or owner only)",
)
def archive_community_announcement(
    community_id: int,
    announcement_id: int,
    _membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Announcement:
    """Transition an announcement to archived status and unpin it."""
    announcement = _get_scoped_announcement(db, community_id, announcement_id)
    announcement.status = AnnouncementStatus.ARCHIVED.value
    announcement.archived_at = datetime.now(timezone.utc)
    announcement.is_pinned = False
    db.commit()
    return _get_scoped_announcement(db, community_id, announcement.id)
