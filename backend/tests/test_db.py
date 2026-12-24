"""Tests for SQLAlchemy engine, PostgreSQL config, and request-scoped sessions."""

from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import Settings
from app.db import create_db_engine, get_db
from app.main import create_app


def test_postgresql_engine_configuration():
    settings = Settings(
        database_url="postgresql+psycopg://user:pass@localhost:5432/notiva_test",
        db_pool_size=3,
        db_max_overflow=7,
    )
    engine = create_db_engine(settings)
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.driver == "psycopg"
        assert engine.url.database == "notiva_test"
    finally:
        engine.dispose()


def test_database_health_endpoint_ok():
    settings = Settings(database_url="sqlite:///:memory:")
    app = create_app(settings)

    with TestClient(app) as client:
        response = client.get("/health/db")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_database_health_endpoint_returns_503_when_unreachable():
    settings = Settings(
        database_url="postgresql+psycopg://invalid:invalid@127.0.0.1:1/missing_db"
    )
    app = create_app(settings)

    with TestClient(app) as client:
        response = client.get("/health/db")

    assert response.status_code == 503
    assert response.json()["detail"] == "Database connection failed"


def test_request_scoped_session_closes_and_rolls_back_on_error():
    settings = Settings(database_url="sqlite:///:memory:")
    app = create_app(settings)
    seen_sessions: list[Session] = []

    @app.get("/_test/session-ok")
    def session_ok(db: Session = Depends(get_db)):
        seen_sessions.append(db)
        return {"is_active": db.is_active}

    @app.get("/_test/session-error")
    def session_error(db: Session = Depends(get_db)):
        seen_sessions.append(db)
        raise RuntimeError("boom")

    with TestClient(app, raise_server_exceptions=False) as client:
        ok_resp = client.get("/_test/session-ok")
        err_resp = client.get("/_test/session-error")

    assert ok_resp.status_code == 200
    assert err_resp.status_code == 500
    assert len(seen_sessions) == 2
    assert seen_sessions[0] is not seen_sessions[1]
    assert not seen_sessions[0].in_transaction()
    assert not seen_sessions[1].in_transaction()
