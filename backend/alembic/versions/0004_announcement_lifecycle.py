"""Add announcement lifecycle status and timestamps.

Revision ID: 0004_announcement_lifecycle
Revises: 0003_announcements
Create Date: 2026-12-25 00:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0004_announcement_lifecycle"
down_revision: Union[str, Sequence[str], None] = "0003_announcements"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add status, published_at, and archived_at columns to announcements."""
    with op.batch_alter_table("announcements") as batch_op:
        batch_op.add_column(
            sa.Column(
                "status",
                sa.String(length=20),
                server_default="draft",
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column("published_at", sa.DateTime(timezone=True), nullable=True)
        )
        batch_op.add_column(
            sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True)
        )
        batch_op.create_check_constraint(
            "ck_announcements_status",
            "status IN ('draft', 'published', 'archived')",
        )


def downgrade() -> None:
    """Remove status, published_at, and archived_at columns from announcements."""
    with op.batch_alter_table("announcements") as batch_op:
        batch_op.drop_constraint("ck_announcements_status", type_="check")
        batch_op.drop_column("archived_at")
        batch_op.drop_column("published_at")
        batch_op.drop_column("status")
