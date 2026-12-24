"""Create issues and issue_status_history tables.

Revision ID: 0007_issues
Revises: 0006_event_cancellation
Create Date: 2026-12-25 00:37:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0007_issues"
down_revision: Union[str, Sequence[str], None] = "0006_event_cancellation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create issues and issue_status_history tables."""
    op.create_table(
        "issues",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("community_id", sa.Integer(), nullable=False),
        sa.Column("reporter_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=True),
        sa.Column(
            "priority",
            sa.String(length=20),
            server_default="medium",
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.String(length=20),
            server_default="open",
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "priority IN ('low', 'medium', 'high')",
            name="ck_issues_priority",
        ),
        sa.CheckConstraint(
            "status IN ('open', 'in_progress', 'resolved', 'closed')",
            name="ck_issues_status",
        ),
        sa.ForeignKeyConstraint(
            ["community_id"], ["communities.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["reporter_id"], ["users.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_issues_community_id", "issues", ["community_id"])
    op.create_index("ix_issues_reporter_id", "issues", ["reporter_id"])

    op.create_table(
        "issue_status_history",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("issue_id", sa.Integer(), nullable=False),
        sa.Column("changed_by_id", sa.Integer(), nullable=True),
        sa.Column("from_status", sa.String(length=20), nullable=True),
        sa.Column("to_status", sa.String(length=20), nullable=False),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "to_status IN ('open', 'in_progress', 'resolved', 'closed')",
            name="ck_issue_status_history_to_status",
        ),
        sa.ForeignKeyConstraint(
            ["changed_by_id"], ["users.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["issue_id"], ["issues.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_issue_status_history_changed_by_id",
        "issue_status_history",
        ["changed_by_id"],
    )
    op.create_index(
        "ix_issue_status_history_issue_id",
        "issue_status_history",
        ["issue_id"],
    )


def downgrade() -> None:
    """Drop issue_status_history and issues tables."""
    op.drop_index(
        "ix_issue_status_history_issue_id", table_name="issue_status_history"
    )
    op.drop_index(
        "ix_issue_status_history_changed_by_id",
        table_name="issue_status_history",
    )
    op.drop_table("issue_status_history")

    op.drop_index("ix_issues_reporter_id", table_name="issues")
    op.drop_index("ix_issues_community_id", table_name="issues")
    op.drop_table("issues")
