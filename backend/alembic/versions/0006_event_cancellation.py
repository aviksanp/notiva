"""Add event cancellation columns.

Revision ID: 0006_event_cancellation
Revises: 0005_events
Create Date: 2026-12-25 00:12:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0006_event_cancellation"
down_revision: Union[str, Sequence[str], None] = "0005_events"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add is_cancelled and cancelled_at columns to events."""
    with op.batch_alter_table("events") as batch_op:
        batch_op.add_column(
            sa.Column(
                "is_cancelled",
                sa.Boolean(),
                server_default=sa.false(),
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True)
        )


def downgrade() -> None:
    """Remove is_cancelled and cancelled_at columns from events."""
    with op.batch_alter_table("events") as batch_op:
        batch_op.drop_column("cancelled_at")
        batch_op.drop_column("is_cancelled")
