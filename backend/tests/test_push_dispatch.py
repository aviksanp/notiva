"""Tests for server-side push notification dispatch without cross-community leakage."""

from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import (
    Community,
    DeviceToken,
    Membership,
    MembershipRole,
    User,
)
from app.security import create_access_token, hash_password
from app.services.notifications import PushMessage


class FakePushDispatcher:
    def __init__(self):
        self.sent: list[PushMessage] = []

    def send_batch(self, messages: list[PushMessage]) -> None:
        self.sent.extend(messages)


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "push_dispatch_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    app = create_app(settings)
    return app, settings


def test_push_dispatch_across_announcements_events_issues_and_tasks(tmp_path: Path):
    app, settings = _setup_app(tmp_path)
    dispatcher = FakePushDispatcher()

    with TestClient(app) as client:
        app.state.push_dispatcher = dispatcher
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            admin = User(
                email="admin@notiva.app",
                username="admin",
                hashed_password=hash_password("StrongPassword123!"),
            )
            member = User(
                email="member@notiva.app",
                username="member",
                hashed_password=hash_password("StrongPassword123!"),
            )
            outsider = User(
                email="outsider@notiva.app",
                username="outsider",
                hashed_password=hash_password("StrongPassword123!"),
            )
            c_eng = Community(name="Engineering", slug="engineering", creator=admin)
            c_other = Community(name="Other", slug="other", creator=outsider)
            session.add_all([admin, member, outsider, c_eng, c_other])
            session.flush()

            session.add_all(
                [
                    Membership(
                        user_id=admin.id,
                        community_id=c_eng.id,
                        role=MembershipRole.ADMIN.value,
                    ),
                    Membership(
                        user_id=member.id,
                        community_id=c_eng.id,
                        role=MembershipRole.MEMBER.value,
                    ),
                    Membership(
                        user_id=outsider.id,
                        community_id=c_other.id,
                        role=MembershipRole.OWNER.value,
                    ),
                ]
            )
            session.add_all(
                [
                    DeviceToken(
                        user_id=admin.id, token="tok-admin", platform="ios"
                    ),
                    DeviceToken(
                        user_id=member.id, token="tok-member", platform="android"
                    ),
                    DeviceToken(
                        user_id=outsider.id,
                        token="tok-outsider",
                        platform="android",
                    ),
                ]
            )
            session.commit()

            cid = c_eng.id
            member_id = member.id
            tokens = {
                "admin": create_access_token(admin.id, settings),
                "member": create_access_token(member.id, settings),
                "outsider": create_access_token(outsider.id, settings),
            }

        # 1. Announcement publish -> member notified, outsider NOT notified
        ann = client.post(
            f"/communities/{cid}/announcements",
            json={"title": "Fire Drill", "body": "At 2pm.", "publish": True},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert ann.status_code == 201
        assert [m.token for m in dispatcher.sent] == ["tok-member"]

        # 2. Event create & cancel -> member notified on create & after registering on cancel
        starts = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
        ev = client.post(
            f"/communities/{cid}/events",
            json={"title": "Town Hall", "starts_at": starts},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        assert ev.status_code == 201
        ev_id = ev.json()["id"]
        assert client.post(
            f"/communities/{cid}/events/{ev_id}/register",
            headers={"Authorization": f"Bearer {tokens['member']}"},
        ).status_code == 200
        assert client.post(
            f"/communities/{cid}/events/{ev_id}/cancel",
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        ).status_code == 200

        # 3. Issue report, assign, and status update -> member & admin notified appropriately
        issue = client.post(
            f"/communities/{cid}/issues",
            json={"title": "AC broken", "description": "Warm air only."},
            headers={"Authorization": f"Bearer {tokens['member']}"},
        )
        issue_id = issue.json()["id"]
        assert client.patch(
            f"/communities/{cid}/issues/{issue_id}/assign",
            json={"assigned_to_id": member_id},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        ).status_code == 200
        assert client.patch(
            f"/communities/{cid}/issues/{issue_id}/status",
            json={"status": "in_progress"},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        ).status_code == 200

        # 4. Task create with assignee & status update -> member & admin notified
        task = client.post(
            f"/communities/{cid}/tasks",
            json={"title": "Check AC filter", "assigned_to_id": member_id},
            headers={"Authorization": f"Bearer {tokens['admin']}"},
        )
        task_id = task.json()["id"]
        assert client.patch(
            f"/communities/{cid}/tasks/{task_id}/status",
            json={"status": "done"},
            headers={"Authorization": f"Bearer {tokens['member']}"},
        ).status_code == 200

        # Verify outsider never received any push or in-app notification
        assert all(m.token != "tok-outsider" for m in dispatcher.sent)
        assert all(m.data["community_id"] == str(cid) for m in dispatcher.sent)
        outsider_notifs = client.get(
            "/notifications",
            headers={"Authorization": f"Bearer {tokens['outsider']}"},
        )
        assert outsider_notifs.status_code == 200
        assert outsider_notifs.json() == []
