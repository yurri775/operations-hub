"""SAP SD : flux de vente simulés et rattachement aux demandes."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sap_sales_orders",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "organization_id",
            sa.Uuid(),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("account_id", sa.Uuid(), sa.ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("order_number", sa.String(10), nullable=False),
        sa.Column("ordered_on", sa.Date(), nullable=False),
        sa.Column("promised_on", sa.Date(), nullable=False),
        sa.Column("delivery_number", sa.String(10)),
        sa.Column("shipped_on", sa.Date()),
        sa.Column("delivered_on", sa.Date()),
        sa.Column("invoice_number", sa.String(10)),
        sa.Column("invoiced_on", sa.Date()),
        sa.Column("billing_disputed", sa.Boolean(), nullable=False),
        sa.UniqueConstraint("organization_id", "order_number"),
    )
    op.create_index("ix_sap_sales_orders_account_id", "sap_sales_orders", ["account_id"])
    op.add_column("requests", sa.Column("sap_order_id", sa.Uuid()))
    op.create_foreign_key(
        "fk_requests_sap_order_id",
        "requests",
        "sap_sales_orders",
        ["sap_order_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_requests_sap_order_id", "requests", ["sap_order_id"])


def downgrade() -> None:
    op.drop_index("ix_requests_sap_order_id", table_name="requests")
    op.drop_constraint("fk_requests_sap_order_id", "requests", type_="foreignkey")
    op.drop_column("requests", "sap_order_id")
    op.drop_table("sap_sales_orders")
