"""Reusable FastAPI dependencies for authentication and community authorization."""

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.db import get_db
from app.models import Community, Membership, MembershipRole, User
from app.security import decode_access_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate a user from a Bearer JWT access token."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    settings: Settings = request.app.state.settings
    try:
        payload = decode_access_token(credentials.credentials, settings)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Ensure the authenticated user account is active."""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account",
        )
    return current_user


def require_community_membership(community_id_param: str = "community_id"):
    """Return a dependency enforcing that the active user belongs to the community."""

    def _dependency(
        request: Request,
        current_user: User = Depends(get_current_active_user),
        db: Session = Depends(get_db),
    ) -> Membership:
        raw_id = request.path_params.get(community_id_param)
        try:
            community_id = int(raw_id)
        except (TypeError, ValueError) as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Invalid {community_id_param}",
            ) from exc

        community = db.get(Community, community_id)
        if community is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Community not found",
            )

        membership = db.scalar(
            select(Membership).where(
                Membership.user_id == current_user.id,
                Membership.community_id == community_id,
            )
        )
        if membership is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not a member of this community",
            )
        return membership

    return _dependency


def require_community_role(
    *allowed_roles: MembershipRole | str,
    community_id_param: str = "community_id",
):
    """Return a dependency enforcing membership and one of the allowed roles."""
    normalized_roles = {
        role.value if isinstance(role, MembershipRole) else str(role)
        for role in allowed_roles
    }
    membership_dep = require_community_membership(community_id_param)

    def _dependency(
        membership: Membership = Depends(membership_dep),
    ) -> Membership:
        if membership.role not in normalized_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient community permissions",
            )
        return membership

    return _dependency


require_community_member = require_community_membership()
require_community_admin = require_community_role(
    MembershipRole.OWNER, MembershipRole.ADMIN
)
require_community_owner = require_community_role(MembershipRole.OWNER)
