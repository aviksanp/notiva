"""Community-scoped resident directory API with search, pagination, and privacy filtering."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import require_community_member
from app.models import Membership, User
from app.schemas import ResidentDirectoryEntry, ResidentDirectoryPage

router = APIRouter(
    prefix="/communities/{community_id}/residents",
    tags=["Directory"],
)


@router.get(
    "",
    response_model=ResidentDirectoryPage,
    summary="Search and list active residents in an authorized community",
)
def list_community_residents(
    community_id: int,
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> ResidentDirectoryPage:
    """Return paginated, privacy-filtered resident profiles for the community."""
    base_filter = [
        Membership.community_id == community_id,
        User.is_active.is_(True),
    ]

    search = q.strip() if q else ""
    if search:
        pattern = f"%{search}%"
        base_filter.append(
            or_(
                User.username.ilike(pattern),
                User.full_name.ilike(pattern),
            )
        )

    total = db.scalar(
        select(func.count(Membership.id))
        .join(User, User.id == Membership.user_id)
        .where(*base_filter)
    ) or 0

    rows = db.execute(
        select(
            User.id,
            User.username,
            User.full_name,
            Membership.role,
            Membership.joined_at,
        )
        .join(Membership, Membership.user_id == User.id)
        .where(*base_filter)
        .order_by(User.username.asc(), User.id.asc())
        .limit(limit)
        .offset(offset)
    ).all()

    items = [
        ResidentDirectoryEntry(
            user_id=row.id,
            username=row.username,
            full_name=row.full_name,
            role=row.role,
            joined_at=row.joined_at,
        )
        for row in rows
    ]

    return ResidentDirectoryPage(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )
