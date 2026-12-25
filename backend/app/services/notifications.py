"""Server-side in-app and push notification dispatch service."""

from dataclasses import dataclass
import logging
from typing import Iterable, Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DeviceToken, Membership, Notification, User

logger = logging.getLogger("notiva.push")


@dataclass(frozen=True)
class PushMessage:
    """Payload delivered to a push notification transport."""

    token: str
    platform: str
    title: str
    body: str
    data: dict[str, str]


class PushDispatcher(Protocol):
    """Transport interface for delivering push notifications."""

    def send_batch(self, messages: list[PushMessage]) -> None:
        """Deliver a batch of push messages."""


class LoggingPushDispatcher:
    """Default push dispatcher that logs outgoing push payloads."""

    def send_batch(self, messages: list[PushMessage]) -> None:
        for msg in messages:
            logger.info(
                "Dispatching push [%s] to %s: %s",
                msg.platform,
                msg.token[:12],
                msg.title,
            )


def get_community_member_ids(
    db: Session,
    community_id: int,
    *,
    exclude_user_id: int | None = None,
) -> list[int]:
    """Return all active user IDs belonging to the given community."""
    stmt = (
        select(Membership.user_id)
        .join(User, User.id == Membership.user_id)
        .where(
            Membership.community_id == community_id,
            User.is_active.is_(True),
        )
    )
    if exclude_user_id is not None:
        stmt = stmt.where(Membership.user_id != exclude_user_id)
    return list(db.scalars(stmt).all())


def dispatch_community_notification(
    db: Session,
    community_id: int,
    recipient_user_ids: Iterable[int | None],
    *,
    notification_type: str,
    title: str,
    body: str,
    push_dispatcher: PushDispatcher | None = None,
) -> list[Notification]:
    """Persist notifications and dispatch push messages only to eligible community members."""
    candidate_ids = {uid for uid in recipient_user_ids if uid is not None}
    if not candidate_ids:
        return []

    eligible_ids = list(
        db.scalars(
            select(Membership.user_id)
            .join(User, User.id == Membership.user_id)
            .where(
                Membership.community_id == community_id,
                Membership.user_id.in_(candidate_ids),
                User.is_active.is_(True),
            )
        ).all()
    )
    if not eligible_ids:
        return []

    notifications = [
        Notification(
            user_id=uid,
            community_id=community_id,
            type=notification_type,
            title=title,
            body=body,
        )
        for uid in eligible_ids
    ]
    db.add_all(notifications)
    db.commit()

    tokens = list(
        db.scalars(
            select(DeviceToken).where(
                DeviceToken.user_id.in_(eligible_ids),
                DeviceToken.is_active.is_(True),
            )
        ).all()
    )
    if tokens and push_dispatcher is not None:
        messages = [
            PushMessage(
                token=dt.token,
                platform=dt.platform,
                title=title,
                body=body,
                data={
                    "community_id": str(community_id),
                    "type": notification_type,
                },
            )
            for dt in tokens
        ]
        push_dispatcher.send_batch(messages)

    return notifications
