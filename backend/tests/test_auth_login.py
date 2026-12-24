"""Tests for user login, JWT creation, expiry/signing config, and auth rejection."""

from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base
from app.main import create_app
from app.models import User
from app.security import create_access_token, decode_access_token, hash_password


def _make_app(tmp_path: Path, **setting_overrides):
    db_file = tmp_path / "auth_login_test.db"
    settings = Settings(
        database_url=f"sqlite:///{db_file.as_posix()}",
        jwt_secret_key="test-secret-key-with-at-least-32-bytes-len",
        jwt_algorithm="HS256",
        jwt_access_token_expire_minutes=45,
        **setting_overrides,
    )
    return create_app(settings), settings


def test_login_returns_usable_jwt_with_configured_expiry(tmp_path: Path):
    app, settings = _make_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        reg = client.post(
            "/auth/register",
            json={
                "email": "alice@notiva.app",
                "username": "alice",
                "password": "StrongPassword123!",
            },
        )
        assert reg.status_code == 201
        user_id = reg.json()["id"]

        login = client.post(
            "/auth/login",
            json={
                "email": "ALICE@notiva.app",
                "password": "StrongPassword123!",
            },
        )
        assert login.status_code == 200
        body = login.json()
        assert body["token_type"] == "bearer"
        assert body["expires_in"] == 45 * 60

        claims = decode_access_token(body["access_token"], settings)
        assert claims["sub"] == str(user_id)
        assert claims["email"] == "alice@notiva.app"
        assert claims["exp"] - claims["iat"] == 45 * 60

        me = client.get(
            "/auth/me",
            headers={"Authorization": f"Bearer {body['access_token']}"},
        )
        assert me.status_code == 200
        assert me.json()["email"] == "alice@notiva.app"


def test_login_rejects_invalid_credentials_safely(tmp_path: Path):
    app, _ = _make_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        client.post(
            "/auth/register",
            json={
                "email": "bob@notiva.app",
                "username": "bob",
                "password": "StrongPassword123!",
            },
        )

        wrong_pw = client.post(
            "/auth/login",
            json={"email": "bob@notiva.app", "password": "WrongPassword!"},
        )
        unknown_email = client.post(
            "/auth/login",
            json={"email": "nobody@notiva.app", "password": "StrongPassword123!"},
        )

        assert wrong_pw.status_code == 401
        assert unknown_email.status_code == 401
        assert wrong_pw.json()["detail"] == "Invalid email or password"
        assert unknown_email.json()["detail"] == "Invalid email or password"


def test_login_rejects_inactive_user_and_expired_or_tampered_tokens(tmp_path: Path):
    app, settings = _make_app(tmp_path)

    with TestClient(app) as client:
        Base.metadata.create_all(app.state.db_engine)
        with app.state.session_factory() as session:
            inactive = User(
                email="inactive@notiva.app",
                username="inactive",
                hashed_password=hash_password("StrongPassword123!"),
                is_active=False,
            )
            session.add(inactive)
            session.commit()
            inactive_id = inactive.id

        res = client.post(
            "/auth/login",
            json={"email": "inactive@notiva.app", "password": "StrongPassword123!"},
        )
        assert res.status_code == 403

        expired_token = create_access_token(
            subject=inactive_id,
            settings=settings,
            expires_delta=timedelta(minutes=-5),
        )
        expired_resp = client.get(
            "/auth/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        )
        assert expired_resp.status_code == 401

        tampered_resp = client.get(
            "/auth/me",
            headers={"Authorization": "Bearer invalid.jwt.token"},
        )
        assert tampered_resp.status_code == 401
