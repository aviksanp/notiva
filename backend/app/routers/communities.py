"""Protected community routes demonstrating membership and role authorization."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import (
    require_community_admin,
    require_community_member,
    require_community_owner,
)
from app.models import Community, Membership
from app.schemas import CommunityResponse, CommunityUpdateRequest, MembershipResponse

router = APIRouter(prefix="/communities", tags=["Communities"])


@router.get(
    "/{community_id}/membership",
    response_model=MembershipResponse,
    summary="Get the current user's membership in a community",
)
def read_my_membership(
    membership: Membership = Depends(require_community_member),
) -> Membership:
    """Return the authenticated member's membership record."""
    return membership


@router.patch(
    "/{community_id}",
    response_model=CommunityResponse,
    summary="Update community settings (owner or admin only)",
)
def update_community(
    community_id: int,
    payload: CommunityUpdateRequest,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> Community:
    """Update community metadata when authorized as owner or admin."""
    community = membership.community
    if payload.name is not None:
        community.name = payload.name
    if payload.description is not None:
        community.description = payload.description
    if payload.is_private is not None:
        community.is_private = payload.is_private
    db.commit()
    db.refresh(community)
    return community


@router.delete(
    "/{community_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a community (owner only)",
)
def delete_community(
    community_id: int,
    membership: Membership = Depends(require_community_owner),
    db: Session = Depends(get_db),
) -> None:
    """Delete a community when authorized as its owner."""
    db.delete(membership.community)
    db.commit()
