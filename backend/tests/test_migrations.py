"""Tests for Alembic migration configuration and initial revision."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text


def test_initial_migration_upgrade_and_downgrade(tmp_path: Path):
    db_file = tmp_path / "notiva_migration_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(alembic_cfg, "head")

    engine = create_engine(db_url)
    try:
        with engine.connect() as conn:
            version = conn.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalar_one()
        assert version == "0001_initial"

        command.downgrade(alembic_cfg, "base")

        with engine.connect() as conn:
            remaining = conn.execute(
                text("SELECT version_num FROM alembic_version")
            ).fetchall()
        assert remaining == []
    finally:
        engine.dispose()
