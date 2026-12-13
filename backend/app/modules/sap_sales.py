from datetime import date
from typing import Annotated

from fastapi import HTTPException, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from sqlalchemy.sql import Subquery

from app.models import SapSalesOrder, ServiceRequest, User
from app.modules.requests import service


class SapOrderIn(BaseModel):
    order_number: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{10}$")] | None


class SapOrderOut(BaseModel):
    order_number: str
    ordered_on: date
    promised_on: date
    delivery_number: str | None
    shipped_on: date | None
    delivered_on: date | None
    invoice_number: str | None
    invoiced_on: date | None
    billing_disputed: bool
    delivery_overdue: bool


class SapSalesStats(BaseModel):
    orders: int
    deliveries_overdue: int
    disputed_invoices: int


class SapRequestFlow(BaseModel):
    order: SapOrderOut | None
    available_order_numbers: list[str]


def for_account(db: Session, request: ServiceRequest) -> list[SapSalesOrder]:
    return list(
        db.scalars(
            select(SapSalesOrder)
            .where(
                SapSalesOrder.organization_id == request.organization_id,
                SapSalesOrder.account_id == request.account_id,
            )
            .order_by(SapSalesOrder.order_number)
        )
    )


def request_flow(db: Session, request: ServiceRequest, editable: bool) -> SapRequestFlow:
    orders = for_account(db, request)
    selected = next((order for order in orders if order.id == request.sap_order_id), None)
    order = None
    if selected:
        order = SapOrderOut(
            order_number=selected.order_number,
            ordered_on=selected.ordered_on,
            promised_on=selected.promised_on,
            delivery_number=selected.delivery_number,
            shipped_on=selected.shipped_on,
            delivered_on=selected.delivered_on,
            invoice_number=selected.invoice_number,
            invoiced_on=selected.invoiced_on,
            billing_disputed=selected.billing_disputed,
            delivery_overdue=selected.delivered_on is None and selected.promised_on < service.now().date(),
        )
    return SapRequestFlow(
        order=order, available_order_numbers=[item.order_number for item in orders] if editable else []
    )


def attach(db: Session, request: ServiceRequest, actor: User, order_number: str | None) -> None:
    orders = for_account(db, request)
    previous = next((order for order in orders if order.id == request.sap_order_id), None)
    order = next((order for order in orders if order.order_number == order_number), None)
    if order_number is not None and order is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "Commande de démonstration introuvable pour ce client."
        )
    order_id = order.id if order else None
    if request.sap_order_id == order_id:
        return
    request.sap_order_id = order_id
    service.add_event(
        db,
        request,
        actor,
        "sap_order_changed",
        "sap_order_number",
        previous.order_number if previous else None,
        order_number,
    )


def reporting_stats(db: Session, scoped_requests: Subquery) -> SapSalesStats:
    orders = func.count(scoped_requests.c.sap_order_id.distinct())
    total, late, disputes = db.execute(
        select(
            orders,
            orders.filter(scoped_requests.c.sap_delivery_overdue),
            orders.filter(scoped_requests.c.sap_disputed_invoice),
        )
    ).one()
    return SapSalesStats(orders=total, deliveries_overdue=late, disputed_invoices=disputes)
