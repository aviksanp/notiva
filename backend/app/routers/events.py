"""Community-scoped event read endpoints with registration status."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_member
from app.models import Event, Membership, RegistrationStatus
from app.schemas import EventResponse

router = APIRouter(
    prefix="/communities/{community_id}/events",
    tags=["Events"],
)


def _serialize_event(event: Event, user_id: int) -> EventResponse:
    registered_count = sum(
        1
        for reg in event.registrations
        if reg.status == RegistrationStatus.REGISTERED.value
    )
    user_reg = next(
        (reg for reg in event.registrations if reg.user_id == user_id), None
    )
    return EventResponse(
        id=event.id,
        community_id=event.community_id,
        created_by_id=event.created_by_id,
        title=event.title,
        description=event.description,
        location=event.location,
        starts_at=event.starts_at,
        ends_at=event.ends_at,
        capacity=event.capacity,
        created_at=event.created_at,
        updated_at=event.updated_at,
        registration_status=user_reg.status if user_reg is not None else None,
        registered_count=registered_count,
    )


@router.get(
    "",
    response_model=list[EventResponse],
    summary="List events for an authorized community",
)
def list_community_events(
    community_id: int,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> list[EventResponse]:
    """Return events belonging only to the specified community."""
    stmt = (
        select(Event)
        .options(selectinload(Event.registrations))
        .where(Event.community_id == community_id)
        .order_by(Event.starts_at.asc(), Event.id.asc())
    )
    events = list(db.scalars(stmt).all())
    return [_serialize_event(event, membership.user_id) for event in events]


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Get event details with the current user's registration status",
)
def get_community_event(
    community_id: int,
    event_id: int,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Return a single event with registration status if in this community."""
    stmt = (
        select(Event)
        .options(selectinload(Event.registrations))
        .where(Event.id == event_id, Event.community_id == community_id)
    )
    event = db.scalar(stmt)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )
    return _serialize_event(event, membership.user_id)
