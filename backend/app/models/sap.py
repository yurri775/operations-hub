"""Instantané local des documents de vente utilisés par la simulation SAP SD."""

import uuid
from datetime import date

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin


class SapSalesOrder(IdMixin, Base):
    __tablename__ = "sap_sales_orders"
    __table_args__ = (UniqueConstraint("organization_id", "order_number"),)

    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"))
    account_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    order_number: Mapped[str] = mapped_column(String(10))
    ordered_on: Mapped[date]
    promised_on: Mapped[date]
    delivery_number: Mapped[str | None] = mapped_column(String(10))
    shipped_on: Mapped[date | None]
    delivered_on: Mapped[date | None]
    invoice_number: Mapped[str | None] = mapped_column(String(10))
    invoiced_on: Mapped[date | None]
    billing_disputed: Mapped[bool] = mapped_column(default=False)
