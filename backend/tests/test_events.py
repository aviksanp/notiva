"""Tests for Event and EventRegistration models and community-scoped read APIs."""

from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import (
    Community,
    Event,
    EventRegistration,
    Membership,
    MembershipRole,
    RegistrationStatus,
    User,
)
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "events_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_members_browse_events_and_detail_with_registration_status(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            alice = User(
                email="alice@notiva.app",
                username="alice",
                hashed_password=hash_password("StrongPassword123!"),
            )
            bob = User(
                email="bob@notiva.app",
                username="bob",
                hashed_password=hash_password("StrongPassword123!"),
            )
            c_eng = Community(name="Engineering", slug="engineering", creator=alice)
            c_design = Community(name="Design", slug="design", creator=bob)
            session.add_all([alice, bob, c_eng, c_design])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=alice.id,
                        community_id=c_eng.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=bob.id,
                        community_id=c_design.id,
                        role=MembershipRole.OWNER.value,
                    ),
                ]
            )
            now = datetime.now(timezone.utc)
            ev1 = Event(
                community_id=c_eng.id,
                created_by_id=alice.id,
                title="Architecture Sync",
                location="Room 4B",
                starts_at=now + timedelta(days=1),
                capacity=25,
            )
            ev2 = Event(
                community_id=c_eng.id,
                created_by_id=alice.id,
                title="Demo Day",
                location="Main Hall",
                starts_at=now + timedelta(days=3),
            )
            ev_other = Event(
                community_id=c_design.id,
                created_by_id=bob.id,
                title="Design Critique",
                starts_at=now + timedelta(days=2),
            )
            session.add_all([ev1, ev2, ev_other])
            session.flush()

            session.add(
                EventRegistration(
                    event_id=ev1.id,
                    user_id=alice.id,
                    status=RegistrationStatus.REGISTERED.value,
                )
            )
            session.commit()

            eng_id = c_eng.id
            design_id = c_design.id
            ev1_id = ev1.id
            ev2_id = ev2.id
            ev_other_id = ev_other.id
            alice_token = create_access_token(alice.id, settings)

        # Unauthenticated -> 401
        assert client.get(f"/communities/{eng_id}/events").status_code == 401

        # List events for Engineering
        list_resp = client.get(
            f"/communities/{eng_id}/events",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert list_resp.status_code == 200
        items = list_resp.json()
        assert [e["title"] for e in items] == ["Architecture Sync", "Demo Day"]
        assert items[0]["registration_status"] == "registered"
        assert items[0]["registered_count"] == 1
        assert items[1]["registration_status"] is None
        assert items[1]["registered_count"] == 0

        # Detail for registered event
        d1 = client.get(
            f"/communities/{eng_id}/events/{ev1_id}",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert d1.status_code == 200
        assert d1.json()["registration_status"] == "registered"

        # Detail for unregistered event
        d2 = client.get(
            f"/communities/{eng_id}/events/{ev2_id}",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert d2.status_code == 200
        assert d2.json()["registration_status"] is None

        # Cross-community isolation -> 404 & 403
        assert (
            client.get(
                f"/communities/{eng_id}/events/{ev_other_id}",
                headers={"Authorization": f"Bearer {alice_token}"},
            ).status_code
            == 404
        )
        assert (
            client.get(
                f"/communities/{design_id}/events",
                headers={"Authorization": f"Bearer {alice_token}"},
            ).status_code
            == 403
        )
