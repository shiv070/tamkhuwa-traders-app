"""store extracted electricity bill details

Revision ID: 20261217_001
Revises: 20261216_001
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261217_001"
down_revision: Union[str, None] = "20261216_001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "electricity_bill_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("owners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("bill_id", sa.Integer(), sa.ForeignKey("bills.id", ondelete="CASCADE"), nullable=False),
        sa.Column("bill_date", sa.Date(), nullable=True),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("provider", sa.String(length=160), nullable=True),
        sa.Column("consumer_number", sa.String(length=80), nullable=True),
        sa.Column("units_consumed", sa.Float(), nullable=True),
        sa.Column("amount_due", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("is_electricity_bill", sa.Boolean(), nullable=True),
        sa.Column("raw_text", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("extracted_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("bill_id", name="uq_electricity_bill_records_bill_id"),
    )
    op.create_index("ix_electricity_bill_records_owner_id", "electricity_bill_records", ["owner_id"])


def downgrade() -> None:
    op.drop_index("ix_electricity_bill_records_owner_id", table_name="electricity_bill_records")
    op.drop_table("electricity_bill_records")
