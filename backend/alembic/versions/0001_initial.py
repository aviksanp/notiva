"""Initial Notiva database baseline.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-24 22:22:00

"""
from typing import Sequence, Union

# revision identifiers, used by Alembic.
revision: str = "0001_initial"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create initial Notiva migration baseline."""
    pass


def downgrade() -> None:
    """Revert initial Notiva migration baseline."""
    pass
