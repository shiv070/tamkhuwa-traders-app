"""store customer bills in the database

Revision ID: 20261216_001
Revises: 20261206_001
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261216_001"
down_revision: Union[str, None] = "20261206_001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "bills",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("owners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=120), nullable=False),
        sa.Column("size", sa.Integer(), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_bills_owner_id", "bills", ["owner_id"])
    op.create_index("ix_bills_customer_id", "bills", ["customer_id"])


def downgrade() -> None:
    op.drop_index("ix_bills_customer_id", table_name="bills")
    op.drop_index("ix_bills_owner_id", table_name="bills")
    op.drop_table("bills")
