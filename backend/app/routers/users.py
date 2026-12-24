"""Profile and community membership endpoints for the signed-in user."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import get_current_active_user
from app.models import Membership, User
from app.schemas import UserMembershipResponse, UserResponse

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
