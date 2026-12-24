"""Tests for event organizer management, registration, cancellation, and attendees."""

from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Membership, MembershipRole, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "events_mgmt_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_organizers_manage_events_and_members_manage_registration(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            admin = User(
                email="admin@notiva.app",
                username="admin",
                hashed_password=hash_password("StrongPassword123!"),
            )
            m1 = User(
                email="m1@notiva.app",
                username="m1",
                hashed_password=hash_password("StrongPassword123!"),
            )
            m2 = User(
                email="m2@notiva.app",
                username="m2",
                hashed_password=hash_password("StrongPassword123!"),
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            community = Community(name="Engineering", slug="engineering", creator=admin)
            session.add_all([admin, m1, m2, outsider, community])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=admin.id,
                        community_id=community.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=m1.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=m2.id,
                        community_id=community.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                ]
            )
            session.commit()

            cid = community.id
            tokens = {
                "admin": create_access_token(admin.id, settings),
                "m1": create_access_token(m1.id, settings),
                "m2": create_access_token(m2.id, settings),
                "outsider": create_access_token(outsider.id, settings),
            }

        starts = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()

        # Member & outsider denied creating event -> 403
        for key in ("m1", "outsider"):
            assert (
                client.post(
                    f"/communities/{cid}/events",
                    json={"title": "Blocked", "starts_at": starts},
                    headers={"Authorization": f"Bearer {tokens[key]}"},
                ).status_code
                == 403
            )

        # Admin creates event with capacity=1
        create_resp = client.post(
            f"/communities/{cid}/events",
            json={
                "title": "Workshop",
                "location": "Lab 1",
                "starts_at": starts,
                "capacity": 1,
            },
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert create_resp.status_code == 201
        ev_id = create_resp.json()["id"]

        # Admin edits event
        patch_resp = client.patch(
            f"/communities/{cid}/events/{ev_id}",
            json={"title": "Workshop (Updated)"},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["title"] == "Workshop (Updated)"

        # m1 registers -> registered; m2 registers -> waitlisted (capacity=1)
        r1 = client.post(
            f"/communities/{cid}/events/{ev_id}/register",
            headers={"Authorization": f"Bearer {tokens['m1']}"},
        )
        assert r1.status_code == 200
        assert r1.json()["status"] == "registered"

        r2 = client.post(
            f"/communities/{cid}/events/{ev_id}/register",
            headers={"Authorization": f"Bearer {tokens['m2']}"},
        )
        assert r2.status_code == 200
        assert r2.json()["status"] == "waitlisted"

        # Attendees endpoint: member denied (403), admin allowed (200)
        assert (
            client.get(
                f"/communities/{cid}/events/{ev_id}/attendees",
                headers={"Authorization": f"Bearer {tokens['m1']}"},
            ).status_code
            == 403
        )
        att_resp = client.get(
            f"/communities/{cid}/events/{ev_id}/attendees",
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert att_resp.status_code == 200
        assert [a["user"]["username"] for a in att_resp.json()] == ["m1", "m2"]

        # m1 cancels their own registration
        del_resp = client.delete(
            f"/communities/{cid}/events/{ev_id}/register",
            headers={"Authorization": f"Bearer {tokens['m1']}"},
        )
        assert del_resp.status_code == 200
        assert del_resp.json()["status"] == "cancelled"

        # Admin cancels the event -> subsequent register/edit rejected (400)
        cancel_resp = client.post(
            f"/communities/{cid}/events/{ev_id}/cancel",
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["is_cancelled"] is True

        assert (
            client.post(
                f"/communities/{cid}/events/{ev_id}/register",
                headers={"Authorization": f"Bearer {tokens['m1']}"},
            ).status_code
            == 400
        )
