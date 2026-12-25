"""Community-scoped event read, organizer management, and registration endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.dependencies import require_community_admin, require_community_member
from app.models import Event, EventRegistration, Membership, RegistrationStatus
from app.schemas import (
    EventAttendeeResponse,
    EventCreateRequest,
    EventRegistrationResponse,
    EventResponse,
    EventUpdateRequest,
)
from app.services.notifications import (
    dispatch_community_notification,
    get_community_member_ids,
)

router = APIRouter(
    prefix="/communities/{community_id}/events",
    tags=["Events"],
)


def _get_scoped_event(db: Session, community_id: int, event_id: int) -> Event:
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
    return event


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
        is_cancelled=event.is_cancelled,
        cancelled_at=event.cancelled_at,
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
    event = _get_scoped_event(db, community_id, event_id)
    return _serialize_event(event, membership.user_id)


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a community event (organizer/admin only)",
)
def create_community_event(
    community_id: int,
    payload: EventCreateRequest,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Create a new event in the community."""
    if payload.ends_at is not None and payload.ends_at < payload.starts_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="ends_at must be after starts_at",
        )

    event = Event(
        community_id=community_id,
        created_by_id=membership.user_id,
        title=payload.title.strip(),
        description=payload.description,
        location=payload.location.strip() if payload.location else None,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        capacity=payload.capacity,
    )
    db.add(event)
    db.commit()
    recipients = get_community_member_ids(
        db, community_id, exclude_user_id=membership.user_id
    )
    dispatch_community_notification(
        db,
        community_id,
        recipients,
        notification_type="event",
        title=f"New Event: {event.title}",
        body=event.location or "A new community event has been scheduled.",
        push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
    )
    refreshed = _get_scoped_event(db, community_id, event.id)
    return _serialize_event(refreshed, membership.user_id)


@router.patch(
    "/{event_id}",
    response_model=EventResponse,
    summary="Edit a community event (organizer/admin only)",
)
def update_community_event(
    community_id: int,
    event_id: int,
    payload: EventUpdateRequest,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Update event details if not cancelled."""
    event = _get_scoped_event(db, community_id, event_id)
    if event.is_cancelled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cancelled events cannot be edited",
        )

    if payload.title is not None:
        event.title = payload.title.strip()
    if payload.description is not None:
        event.description = payload.description
    if payload.location is not None:
        event.location = payload.location.strip() if payload.location else None
    if payload.starts_at is not None:
        event.starts_at = payload.starts_at
    if payload.ends_at is not None:
        event.ends_at = payload.ends_at
    if payload.capacity is not None:
        event.capacity = payload.capacity

    if event.ends_at is not None and event.ends_at < event.starts_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="ends_at must be after starts_at",
        )

    db.commit()
    refreshed = _get_scoped_event(db, community_id, event.id)
    return _serialize_event(refreshed, membership.user_id)


@router.post(
    "/{event_id}/cancel",
    response_model=EventResponse,
    summary="Cancel a community event (organizer/admin only)",
)
def cancel_community_event(
    community_id: int,
    event_id: int,
    request: Request,
    membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> EventResponse:
    """Mark an event as cancelled."""
    event = _get_scoped_event(db, community_id, event_id)
    event.is_cancelled = True
    event.cancelled_at = event.cancelled_at or datetime.now(timezone.utc)
    db.commit()
    registered_ids = [
        reg.user_id
        for reg in event.registrations
        if reg.status
        in {
            RegistrationStatus.REGISTERED.value,
            RegistrationStatus.WAITLISTED.value,
        }
        and reg.user_id != membership.user_id
    ]
    dispatch_community_notification(
        db,
        community_id,
        registered_ids,
        notification_type="event_cancelled",
        title=f"Event Cancelled: {event.title}",
        body="This community event has been cancelled.",
        push_dispatcher=getattr(request.app.state, "push_dispatcher", None),
    )
    refreshed = _get_scoped_event(db, community_id, event.id)
    return _serialize_event(refreshed, membership.user_id)


@router.get(
    "/{event_id}/attendees",
    response_model=list[EventAttendeeResponse],
    summary="List event attendees (organizer/admin only)",
)
def list_event_attendees(
    community_id: int,
    event_id: int,
    _membership: Membership = Depends(require_community_admin),
    db: Session = Depends(get_db),
) -> list[EventRegistration]:
    """Return registrations and user info for an event."""
    _get_scoped_event(db, community_id, event_id)
    stmt = (
        select(EventRegistration)
        .options(selectinload(EventRegistration.user))
        .where(EventRegistration.event_id == event_id)
        .order_by(EventRegistration.registered_at.asc(), EventRegistration.id.asc())
    )
    return list(db.scalars(stmt).all())


@router.post(
    "/{event_id}/register",
    response_model=EventRegistrationResponse,
    summary="Register the signed-in member for an event",
)
def register_for_event(
    community_id: int,
    event_id: int,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> EventRegistration:
    """Register (or waitlist if at capacity) the signed-in member."""
    event = _get_scoped_event(db, community_id, event_id)
    if event.is_cancelled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot register for a cancelled event",
        )

    existing = next(
        (reg for reg in event.registrations if reg.user_id == membership.user_id),
        None,
    )
    if (
        existing is not None
        and existing.status == RegistrationStatus.REGISTERED.value
    ):
        return existing

    registered_count = sum(
        1
        for reg in event.registrations
        if reg.status == RegistrationStatus.REGISTERED.value
    )
    target_status = (
        RegistrationStatus.WAITLISTED.value
        if event.capacity is not None and registered_count >= event.capacity
        else RegistrationStatus.REGISTERED.value
    )

    if existing is not None:
        existing.status = target_status
        existing.registered_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(existing)
        return existing

    registration = EventRegistration(
        event_id=event.id,
        user_id=membership.user_id,
        status=target_status,
    )
    db.add(registration)
    db.commit()
    db.refresh(registration)
    return registration


@router.delete(
    "/{event_id}/register",
    response_model=EventRegistrationResponse,
    summary="Cancel the signed-in member's event registration",
)
def cancel_event_registration(
    community_id: int,
    event_id: int,
    membership: Membership = Depends(require_community_member),
    db: Session = Depends(get_db),
) -> EventRegistration:
    """Cancel the signed-in member's registration for an event."""
    _get_scoped_event(db, community_id, event_id)
    registration = db.scalar(
        select(EventRegistration).where(
            EventRegistration.event_id == event_id,
            EventRegistration.user_id == membership.user_id,
        )
    )
    if registration is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registration not found",
        )

    registration.status = RegistrationStatus.CANCELLED.value
    db.commit()
    db.refresh(registration)
    return registration
