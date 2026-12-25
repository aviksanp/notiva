"""Tests for production configuration validation and operational logging."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import DEFAULT_DEV_JWT_SECRET, Settings
from app.main import create_app


def test_production_rejects_default_or_short_jwt_secret(tmp_path: Path):
    db_file = tmp_path / "prod_invalid.db"
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        create_app(
            Settings(
                environment="production",
                database_url=f"sqlite:///{db_file.as_posix()}",
                jwt_secret_key=DEFAULT_DEV_JWT_SECRET,
            )
        )

    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        create_app(
            Settings(
                environment="production",
                database_url=f"sqlite:///{db_file.as_posix()}",
                jwt_secret_key="too-short",
            )
        )


def test_production_starts_with_strong_secret_and_logs_requests(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
):
    db_file = tmp_path / "prod_valid.db"
    app = create_app(
        Settings(
            environment="production",
            debug=False,
            database_url=f"sqlite:///{db_file.as_posix()}",
            jwt_secret_key="a-very-strong-production-secret-key-at-least-32-chars",
            log_level="INFO",
        )
    )

    with caplog.at_level("INFO", logger="notiva.api"):
        with TestClient(app) as client:
            resp = client.get("/health")

    assert resp.status_code == 200
    assert "GET /health -> 200" in caplog.text
