"""Add assigned_to_id to issues table.

Revision ID: 0008_issue_assignment
Revises: 0007_issues
Create Date: 2026-12-25 00:41:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0008_issue_assignment"
down_revision: Union[str, Sequence[str], None] = "0007_issues"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add assigned_to_id column, FK, and index to issues."""
    with op.batch_alter_table("issues") as batch_op:
        batch_op.add_column(
            sa.Column("assigned_to_id", sa.Integer(), nullable=True)
        )
        batch_op.create_foreign_key(
            "fk_issues_assigned_to_id_users",
            "users",
            ["assigned_to_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_issues_assigned_to_id", ["assigned_to_id"])


def downgrade() -> None:
    """Remove assigned_to_id column, FK, and index from issues."""
    with op.batch_alter_table("issues") as batch_op:
        batch_op.drop_index("ix_issues_assigned_to_id")
        batch_op.drop_constraint(
            "fk_issues_assigned_to_id_users", type_="foreignkey"
        )
        batch_op.drop_column("assigned_to_id")
