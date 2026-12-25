"""Tests for Alembic migration configuration and schema revisions."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text


def test_migrations_upgrade_and_downgrade(tmp_path: Path):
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
        assert version == "0011_notification_preferences"

        table_names = set(inspect(engine).get_table_names())
        assert {
            "users",
            "communities",
            "memberships",
            "announcements",
            "events",
            "event_registrations",
            "issues",
            "issue_status_history",
            "tasks",
            "device_tokens",
            "notifications",
            "notification_preferences",
        }.issubset(table_names)

        command.downgrade(alembic_cfg, "base")

        table_names_after = set(inspect(engine).get_table_names())
        assert "users" not in table_names_after
        assert "communities" not in table_names_after
        assert "memberships" not in table_names_after
        assert "announcements" not in table_names_after
        assert "events" not in table_names_after
        assert "event_registrations" not in table_names_after
        assert "issues" not in table_names_after
        assert "issue_status_history" not in table_names_after
        assert "tasks" not in table_names_after
        assert "device_tokens" not in table_names_after
        assert "notifications" not in table_names_after
        assert "notification_preferences" not in table_names_after

        with engine.connect() as conn:
            remaining = conn.execute(
                text("SELECT version_num FROM alembic_version")
            ).fetchall()
        assert remaining == []
    finally:
        engine.dispose()
