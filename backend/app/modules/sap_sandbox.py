"""Lecture des commandes SAP S/4HANA via le bac à sable officiel."""

from collections import defaultdict
from decimal import Decimal, InvalidOperation
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response, status
from pydantic import AliasPath, BaseModel, Field, SecretStr, field_validator

from app.config import get_settings
from app.deps import require_roles
from app.models import Role, User

SALES_ORDER_API = "https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap/API_SALES_ORDER_SRV"
ORDER_FIELDS = (
    "SalesOrder,SoldToParty,SalesOrganization,OverallDeliveryStatus,TotalNetAmount,TransactionCurrency"
)
ITEM_FIELDS = (
    "SalesOrderItem",
    "Material",
    "SalesOrderItemText",
    "RequestedQuantity",
    "RequestedQuantityUnit",
    "NetAmount",
    "TransactionCurrency",
)
FLOW_FIELDS = ("SubsequentDocument", "SubsequentDocumentCategory", "ProcessFlowLevel")
HEADER_FLOW = "to_SubsequentProcFlowDoc"
ITEM_FLOW = "to_SubsequentProcFlowDocItem"
ITEM_PREDECESSOR_FIELDS = ("SubsqntDocItmPrecdgDocument", "SubsqntDocItmPrecdgDocCategory")
PAGE_SIZE = 20
router = APIRouter(prefix="/api/sap/sandbox", tags=["sap-sandbox"])
Manager = Annotated[User, Depends(require_roles(Role.ADMIN, Role.MANAGER))]


class SandboxLinkedDocument(BaseModel):
    number: str = Field(validation_alias="SubsequentDocument")
    category: str = Field(validation_alias="SubsequentDocumentCategory")
    level: int = Field(ge=0, validation_alias="ProcessFlowLevel")
    predecessor_number: str = Field(default="", validation_alias="SubsqntDocItmPrecdgDocument")
    predecessor_category: str = Field(default="", validation_alias="SubsqntDocItmPrecdgDocCategory")


class SandboxDocumentFlow(BaseModel):
    documents: list[SandboxLinkedDocument] = Field(validation_alias="results")
    has_more: bool = Field(default=False, validation_alias="__next")

    @field_validator("has_more", mode="before")
    @classmethod
    def has_next_page(cls, next_page: object) -> bool:
        return isinstance(next_page, str) and bool(next_page)


class SandboxOrderItem(BaseModel):
    item_number: str = Field(validation_alias="SalesOrderItem")
    material: str = Field(validation_alias="Material")
    description: str = Field(validation_alias="SalesOrderItemText")
    quantity: str = Field(validation_alias="RequestedQuantity")
    unit: str = Field(validation_alias="RequestedQuantityUnit")
    net_amount: str = Field(validation_alias="NetAmount")
    currency: str = Field(validation_alias="TransactionCurrency")
    document_flow: SandboxDocumentFlow = Field(validation_alias=ITEM_FLOW)


class SandboxOrderSummary(BaseModel):
    order_number: str = Field(validation_alias="SalesOrder", pattern=r"^[0-9]{1,10}$")
    sold_to_party: str = Field(validation_alias="SoldToParty")
    sales_organization: str = Field(validation_alias="SalesOrganization")
    delivery_status_code: str | None = Field(default=None, validation_alias="OverallDeliveryStatus")
    total_net_amount: str = Field(validation_alias="TotalNetAmount")
    currency: str = Field(validation_alias="TransactionCurrency")


class SandboxOrder(SandboxOrderSummary):
    items: list[SandboxOrderItem] = Field(validation_alias=AliasPath("to_Item", "results"))
    items_have_more: bool = Field(default=False, validation_alias=AliasPath("to_Item", "__next"))
    document_flow: SandboxDocumentFlow = Field(validation_alias=HEADER_FLOW)

    @field_validator("items_have_more", mode="before")
    @classmethod
    def has_next_page(cls, next_page: object) -> bool:
        return isinstance(next_page, str) and bool(next_page)


class SapResponse(BaseModel):
    d: SandboxOrder


class SapOrderList(BaseModel):
    results: list[SandboxOrderSummary]
    next_page: str | None = Field(default=None, validation_alias="__next")


class SapOrderListResponse(BaseModel):
    d: SapOrderList


class SandboxOrderPage(BaseModel):
    orders: list[SandboxOrderSummary]
    next_offset: int | None
    totals_by_currency: dict[str, Decimal]


def _read_sap(client: httpx.Client, api_key: SecretStr, path: str, params: dict[str, str]) -> bytes:
    try:
        response = client.get(
            f"{SALES_ORDER_API}/{path}",
            params={**params, "$format": "json"},
            headers={"APIKey": api_key.get_secret_value().strip(), "Accept": "application/json"},
            follow_redirects=False,
        )
    except httpx.TimeoutException as error:
        raise HTTPException(
            status.HTTP_504_GATEWAY_TIMEOUT, "Le bac à sable SAP ne répond pas à temps."
        ) from error
    except httpx.HTTPError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Impossible de joindre le bac à sable SAP."
        ) from error

    if response.status_code == 404:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Commande introuvable dans le bac à sable SAP.")
    if response.status_code in (401, 403):
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "SAP a refusé la clé du bac à sable.")
    if response.status_code != 200:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Le bac à sable SAP a renvoyé une erreur.")
    return response.content


def read_order(client: httpx.Client, api_key: SecretStr, number: str) -> SandboxOrder:
    selected_fields = [
        ORDER_FIELDS,
        *(f"to_Item/{field}" for field in ITEM_FIELDS),
        *(f"{HEADER_FLOW}/{field}" for field in FLOW_FIELDS),
        *(f"to_Item/{ITEM_FLOW}/{field}" for field in (*FLOW_FIELDS, *ITEM_PREDECESSOR_FIELDS)),
    ]
    payload = _read_sap(
        client,
        api_key,
        f"A_SalesOrder('{number}')",
        {"$select": ",".join(selected_fields), "$expand": f"{HEADER_FLOW},to_Item/{ITEM_FLOW}"},
    )
    try:
        order = SapResponse.model_validate_json(payload).d
    except ValueError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "La réponse SAP est illisible.") from error
    if order.order_number.lstrip("0") != number.lstrip("0"):
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "SAP a renvoyé une autre référence de commande.")
    return order


def read_orders(client: httpx.Client, api_key: SecretStr, offset: int) -> SandboxOrderPage:
    payload = _read_sap(
        client,
        api_key,
        "A_SalesOrder",
        {
            "$select": ORDER_FIELDS,
            "$orderby": "SalesOrder asc",
            "$top": str(PAGE_SIZE + 1),
            "$skip": str(offset),
        },
    )
    try:
        page = SapOrderListResponse.model_validate_json(payload).d
        orders = page.results[:PAGE_SIZE]
        totals: dict[str, Decimal] = defaultdict(Decimal)
        for order in orders:
            if order.currency and order.total_net_amount:
                net = Decimal(order.total_net_amount)
                if not net.is_finite():
                    raise ValueError("Non-finite order amount")
                totals[order.currency] += net
    except (ValueError, InvalidOperation) as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "La réponse SAP est illisible.") from error
    has_more = bool(orders) and (len(page.results) > PAGE_SIZE or bool(page.next_page))
    return SandboxOrderPage(
        orders=orders,
        next_offset=offset + len(orders) if has_more else None,
        totals_by_currency=dict(totals),
    )


def _sandbox_key() -> SecretStr:
    api_key = get_settings().sap_sandbox_api_key
    if not api_key.get_secret_value().strip():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Renseignez SAP_SANDBOX_API_KEY dans l’environnement de l’API pour activer la consultation.",
        )
    return api_key


@router.get("/orders", response_model=SandboxOrderPage)
def list_orders(
    user: Manager, response: Response, offset: Annotated[int, Query(ge=0)] = 0
) -> SandboxOrderPage:
    api_key = _sandbox_key()
    with httpx.Client(timeout=10.0) as client:
        page = read_orders(client, api_key, offset)
    response.headers["Cache-Control"] = "no-store"
    return page


@router.get("/orders/{number}", response_model=SandboxOrder)
def get_order(
    number: Annotated[str, Path(pattern=r"^[0-9]{1,10}$")], user: Manager, response: Response
) -> SandboxOrder:
    api_key = _sandbox_key()
    with httpx.Client(timeout=10.0) as client:
        order = read_order(client, api_key, number)
    response.headers["Cache-Control"] = "no-store"
    return order
