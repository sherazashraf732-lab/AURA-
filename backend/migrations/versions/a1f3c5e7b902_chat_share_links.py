"""chat share links

Revision ID: a1f3c5e7b902
Revises: 2ce19d7aa913
Create Date: 2026-12-01 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a1f3c5e7b902"
down_revision: str | Sequence[str] | None = "2ce19d7aa913"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "conversations", sa.Column("share_token_hash", sa.String(length=64), nullable=True)
    )
    op.create_unique_constraint(
        op.f("uq_conversations_share_token_hash"), "conversations", ["share_token_hash"]
    )


def downgrade() -> None:
    op.drop_constraint(op.f("uq_conversations_share_token_hash"), "conversations", type_="unique")
    op.drop_column("conversations", "share_token_hash")
