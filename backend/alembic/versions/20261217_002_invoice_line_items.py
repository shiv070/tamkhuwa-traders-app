"""store extracted invoice line items

Revision ID: 20261217_002
Revises: 20261217_001
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261217_002"
down_revision: Union[str, None] = "20261217_001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("electricity_bill_records", sa.Column("total_amount", sa.Numeric(precision=12, scale=2), nullable=True))
    op.create_table(
        "bill_line_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("record_id", sa.Integer(), sa.ForeignKey("electricity_bill_records.id", ondelete="CASCADE"), nullable=False),
        sa.Column("description", sa.String(length=300), nullable=False),
        sa.Column("quantity", sa.Float(), nullable=True),
        sa.Column("unit", sa.String(length=40), nullable=True),
        sa.Column("unit_price", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("line_total", sa.Numeric(precision=12, scale=2), nullable=True),
    )
    op.create_index("ix_bill_line_items_record_id", "bill_line_items", ["record_id"])


def downgrade() -> None:
    op.drop_index("ix_bill_line_items_record_id", table_name="bill_line_items")
    op.drop_table("bill_line_items")
    op.drop_column("electricity_bill_records", "total_amount")
