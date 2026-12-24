"""Tests for account registration and secure password hashing."""

from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import User
from app.security import verify_password


def _build_test_app(tmp_path: Path):
    db_file = tmp_path / "auth_register_test.db"
    settings = Settings(database_url=f"sqlite:///{db_file.as_posix()}")
    app = create_app(settings)
    return app


def test_register_user_creates_account_with_hashed_password(tmp_path: Path):
    app = _build_test_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        response = client.post(
            "/auth/register",
            json={
                "email": "Alice@Notiva.App",
                "username": "alice_dev",
                "full_name": "Alice Developer",
                "password": "StrongPassword123!",
            },
        )

        assert response.status_code == 201
        data = response.json()
        assert data["email"] == "alice@notiva.app"
        assert data["username"] == "alice_dev"
        assert data["full_name"] == "Alice Developer"
        assert data["is_active"] is True
        assert "id" in data
        assert "created_at" in data
        assert "password" not in data
        assert "hashed_password" not in data

        with app.state.session_factory() as session:
            db_user = session.scalar(
                select(User).where(User.email == "alice@notiva.app")
            )
            assert db_user is not None
            assert db_user.hashed_password != "StrongPassword123!"
            assert db_user.hashed_password.startswith("$2")
            assert verify_password("StrongPassword123!", db_user.hashed_password)


def test_register_user_rejects_duplicate_email_and_username(tmp_path: Path):
    app = _build_test_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        first = client.post(
            "/auth/register",
            json={
                "email": "bob@notiva.app",
                "username": "bob",
                "password": "StrongPassword123!",
            },
        )
        assert first.status_code == 201

        dup_email = client.post(
            "/auth/register",
            json={
                "email": "bob@notiva.app",
                "username": "bob2",
                "password": "StrongPassword123!",
            },
        )
        assert dup_email.status_code == 409
        assert dup_email.json()["detail"] == "Email already registered"

        dup_username = client.post(
            "/auth/register",
            json={
                "email": "bob2@notiva.app",
                "username": "bob",
                "password": "StrongPassword123!",
            },
        )
        assert dup_username.status_code == 409
        assert dup_username.json()["detail"] == "Username already taken"


def test_register_user_validates_payload(tmp_path: Path):
    app = _build_test_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        bad_email = client.post(
            "/auth/register",
            json={
                "email": "not-an-email",
                "username": "valid_user",
                "password": "StrongPassword123!",
            },
        )
        assert bad_email.status_code == 422

        short_password = client.post(
            "/auth/register",
            json={
                "email": "carol@notiva.app",
                "username": "carol",
                "password": "short",
            },
        )
        assert short_password.status_code == 422
