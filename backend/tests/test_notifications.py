"""Tests for Notification, DeviceToken, and in-app notification APIs."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import Community, Notification, User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "notifications_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_users_retrieve_own_notifications_and_mark_read(tmp_path: Path):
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
            community = Community(name="Engineering", slug="engineering", creator=alice)
            session.add_all([alice, bob, community])
            session.flush()

            n1 = Notification(
                user_id=alice.id,
                community_id=community.id,
                type="announcement",
                title="New Notice",
                body="Sprint planning moved to 11am.",
            )
            n2 = Notification(
                user_id=alice.id,
                community_id=community.id,
                type="task",
                title="Task Assigned",
                body="You were assigned to Inspect HVAC.",
            )
            n_bob = Notification(
                user_id=bob.id,
                community_id=community.id,
                type="issue",
                title="Bob's Private Alert",
                body="Only for Bob.",
            )
            session.add_all([n1, n2, n_bob])
            session.commit()

            n1_id = n1.id
            n_bob_id = n_bob.id
            alice_token = create_access_token(alice.id, settings)

        # Unauthenticated -> 401
        assert client.get("/notifications").status_code == 401

        # Alice sees only her 2 notifications
        list_resp = client.get(
            "/notifications",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert list_resp.status_code == 200
        assert {item["title"] for item in list_resp.json()} == {
            "New Notice",
            "Task Assigned",
        }

        # Alice marks n1 as read -> 200; cannot mark Bob's notification -> 404
        read_resp = client.post(
            f"/notifications/{n1_id}/read",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert read_resp.status_code == 200
        assert read_resp.json()["is_read"] is True
        assert read_resp.json()["read_at"] is not None

        assert (
            client.post(
                f"/notifications/{n_bob_id}/read",
                headers={"Authorization": f"Bearer {alice_token}"},
            ).status_code
            == 404
        )

        # unread_only=true returns only n2
        unread_resp = client.get(
            "/notifications?unread_only=true",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert [item["title"] for item in unread_resp.json()] == ["Task Assigned"]

        # read-all marks remaining unread notification
        read_all_resp = client.post(
            "/notifications/read-all",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert read_all_resp.status_code == 200
        assert read_all_resp.json() == {"updated": 1}

        # Device token registration & deletion
        reg_tok = client.post(
            "/notifications/device-tokens",
            json={"token": "fcm-token-123", "platform": "android"},
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert reg_tok.status_code == 201
        assert reg_tok.json()["platform"] == "android"

        del_tok = client.delete(
            "/notifications/device-tokens/fcm-token-123",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert del_tok.status_code == 204
