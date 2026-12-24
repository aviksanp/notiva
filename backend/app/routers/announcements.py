"""Community-scoped announcement list and detail endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_member
from app.models import Announcement, Membership
from app.schemas import AnnouncementResponse

router = APIRouter(
    prefix="/communities/{community_id}/announcements",
    tags=["Announcements"],
)


@router.get(
    "",
    response_model=list[AnnouncementResponse],
    summary="List announcements for an authorized community",
)
def list_community_announcements(
    community_id: int,
    _membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[Announcement]:
    """Return announcements belonging only to the specified community."""
    stmt = (
        select(Announcement)
        .options(selectinload(Announcement.author))
        .where(Announcement.community_id == community_id)
        .order_by(
            Announcement.is_pinned.desc(),
            Announcement.created_at.desc(),
            Announcement.id.desc(),
        )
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
