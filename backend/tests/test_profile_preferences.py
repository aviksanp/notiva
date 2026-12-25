"""Tests for profile editing and notification preference APIs."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import User
from app.security import create_access_token, hash_password


def _setup_app(tmp_path: Path):
    db_file = tmp_path / "profile_prefs_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
    )
    return create_app(settings), settings


def test_user_updates_profile_and_notification_preferences(tmp_path: Path):
    app, settings = _setup_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            alice = User(
                email="alice@notiva.app",
                username="alice",
                full_name="Alice",
                hashed_password=hash_password("StrongPassword123!"),
            )
            bob = User(
                email="bob@notiva.app",
                username="bob",
                hashed_password=hash_password("StrongPassword123!"),
            )
            session.add_all([alice, bob])
            session.commit()
            alice_token = create_access_token(alice.id, settings)

        # Profile update validation: duplicate username -> 409, too short -> 422
        assert (
            client.patch(
                "/users/me",
                json={"username": "bob"},
                headers={"Authorization": f"Bearer {alice_token}"},
            ).status_code
            == 409
        )
        assert (
            client.patch(
                "/users/me",
                json={"username": "ab"},
                headers={"Authorization": f"Bearer {alice_token}"},
            ).status_code
            == 422
        )

        # Valid profile update persists
        upd = client.patch(
            "/users/me",
            json={"username": "alice_updated", "full_name": "Alice Smith"},
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert upd.status_code == 200
        assert upd.json()["username"] == "alice_updated"
        assert upd.json()["full_name"] == "Alice Smith"
        assert upd.json()["email"] == "alice@notiva.app"

        # Default notification preferences are all True
        prefs_get = client.get(
            "/users/me/notification-preferences",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert prefs_get.status_code == 200
        assert prefs_get.json()["push_enabled"] is True
        assert prefs_get.json()["events_enabled"] is True

        # Update preferences and verify persistence
        prefs_put = client.put(
            "/users/me/notification-preferences",
            json={"push_enabled": False, "events_enabled": False},
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert prefs_put.status_code == 200
        assert prefs_put.json()["push_enabled"] is False
        assert prefs_put.json()["events_enabled"] is False
        assert prefs_put.json()["announcements_enabled"] is True

        prefs_get2 = client.get(
            "/users/me/notification-preferences",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert prefs_get2.json()["push_enabled"] is False
        assert prefs_get2.json()["events_enabled"] is False
