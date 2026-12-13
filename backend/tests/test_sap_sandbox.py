import httpx
import pytest
from fastapi import HTTPException
from pydantic import SecretStr

from app.config import get_settings
from app.modules import sap_sandbox
from app.modules.sap_sandbox import SandboxOrder, read_order, read_orders
from tests.conftest import login, make_org

SAP_ORDER = {
    "SalesOrder": "0000000001",
    "SoldToParty": "17100001",
    "SalesOrganization": "1710",
    "OverallDeliveryStatus": "A",
    "TotalNetAmount": "52.65",
    "TransactionCurrency": "USD",
    "to_Item": {"results": []},
    "to_SubsequentProcFlowDoc": {"results": []},
}


def test_sap_sandbox_reads_only_the_requested_order():
    def handle(request):
        assert request.method == "GET"
        assert request.url.host == "sandbox.api.sap.com"
        assert request.url.path.endswith("/A_SalesOrder('1')")
        assert (
            request.url.params["$expand"] == "to_SubsequentProcFlowDoc,to_Item/to_SubsequentProcFlowDocItem"
        )
        assert "to_Item/RequestedQuantity" in request.url.params["$select"].split(",")
        assert "to_Item/to_SubsequentProcFlowDocItem/SubsequentDocument" in request.url.params[
            "$select"
        ].split(",")
        assert request.headers["APIKey"] == "test-key"
        return httpx.Response(
            200,
            json={
                "d": {
                    **SAP_ORDER,
                    "to_Item": {
                        "results": [
                            {
                                "SalesOrderItem": "10",
                                "Material": "TG11",
                                "SalesOrderItemText": "Article de démonstration",
                                "RequestedQuantity": "3",
                                "RequestedQuantityUnit": "PC",
                                "NetAmount": "52.65",
                                "TransactionCurrency": "USD",
                                "to_SubsequentProcFlowDocItem": {
                                    "results": [
                                        {
                                            "SubsequentDocument": "80000000",
                                            "SubsequentDocumentCategory": "J",
                                            "ProcessFlowLevel": "0",
                                            "SubsqntDocItmPrecdgDocument": "1",
                                            "SubsqntDocItmPrecdgDocCategory": "C",
                                        }
                                    ],
                                    "__next": "https://example.com/next-post",
                                },
                            }
                        ],
                        "__next": "https://example.com/next",
                    },
                    "UnrequestedField": "ignored",
                }
            },
        )

    with httpx.Client(transport=httpx.MockTransport(handle)) as client:
        order = read_order(client, SecretStr("test-key"), "1")
    assert order.model_dump() == {
        "order_number": "0000000001",
        "sold_to_party": "17100001",
        "sales_organization": "1710",
        "delivery_status_code": "A",
        "total_net_amount": "52.65",
        "currency": "USD",
        "items": [
            {
                "item_number": "10",
                "material": "TG11",
                "description": "Article de démonstration",
                "quantity": "3",
                "unit": "PC",
                "net_amount": "52.65",
                "currency": "USD",
                "document_flow": {
                    "documents": [
                        {
                            "number": "80000000",
                            "category": "J",
                            "level": 0,
                            "predecessor_number": "1",
                            "predecessor_category": "C",
                        }
                    ],
                    "has_more": True,
                },
            }
        ],
        "items_have_more": True,
        "document_flow": {"documents": [], "has_more": False},
    }


def test_sap_sandbox_order_list_paginates_and_totals_only_returned_rows_by_currency():
    def handle(request):
        assert request.url.path.endswith("/A_SalesOrder")
        assert request.headers["APIKey"] == "test-key"
        assert request.url.params["$top"] == "21"
        assert request.url.params["$skip"] == "20"
        assert request.url.params["$orderby"] == "SalesOrder asc"
        return httpx.Response(
            200,
            json={
                "d": {
                    "results": [
                        {
                            **SAP_ORDER,
                            "SalesOrder": str(number),
                            "TotalNetAmount": "0.10" if number % 2 else "-0.03",
                            "TransactionCurrency": "EUR" if number == 22 else "USD",
                        }
                        for number in range(21, 42)
                    ]
                }
            },
        )

    with httpx.Client(transport=httpx.MockTransport(handle)) as client:
        page = read_orders(client, SecretStr("test-key"), 20)
    assert [order.order_number for order in page.orders] == [str(number) for number in range(21, 41)]
    assert page.next_offset == 40
    assert page.model_dump(mode="json")["totals_by_currency"] == {"USD": "0.73", "EUR": "-0.03"}


@pytest.mark.parametrize("upstream, expected", [(404, 404), (401, 502), (302, 502), (200, 502)])
def test_sap_sandbox_reports_upstream_errors_without_revealing_the_payload(upstream, expected):
    def handle(request):
        assert request.url.host == "sandbox.api.sap.com"
        return httpx.Response(
            upstream, headers={"Location": "https://example.com"}, text="SAP raw error payload"
        )

    with (
        httpx.Client(transport=httpx.MockTransport(handle), follow_redirects=True) as client,
        pytest.raises(HTTPException) as error,
    ):
        read_order(client, SecretStr("test-key"), "1")
    assert error.value.status_code == expected
    assert "SAP raw error payload" not in error.value.detail
    assert "test-key" not in error.value.detail


def test_sap_sandbox_route_checks_roles_number_and_configuration(client, db, monkeypatch):
    org = make_org(db)
    path = "/api/sap/sandbox/orders/1"
    list_path = "/api/sap/sandbox/orders"
    monkeypatch.setattr(get_settings(), "sap_sandbox_api_key", SecretStr(""))
    assert client.get(path).status_code == 401
    assert client.get(list_path).status_code == 401
    login(client, org["AGENT"])
    assert client.get(path).status_code == 403
    assert client.get(list_path).status_code == 403
    login(client, org["VIEWER"])
    assert client.get(path).status_code == 403
    login(client, org["MANAGER"])
    assert client.get("/api/sap/sandbox/orders/invalid").status_code == 422
    assert client.get(path).status_code == 503
    assert client.get(list_path).status_code == 503
    assert client.get(f"{list_path}?offset=-1").status_code == 422

    def lookup(_, key, number):
        assert key.get_secret_value() == "test-key"
        return SandboxOrder.model_validate({**SAP_ORDER, "SalesOrder": number, "OverallDeliveryStatus": None})

    monkeypatch.setattr(get_settings(), "sap_sandbox_api_key", SecretStr("test-key"))
    monkeypatch.setattr(sap_sandbox, "read_order", lookup)
    response = client.get(path)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "order_number": "1",
        "sold_to_party": "17100001",
        "sales_organization": "1710",
        "delivery_status_code": None,
        "total_net_amount": "52.65",
        "currency": "USD",
        "items": [],
        "items_have_more": False,
        "document_flow": {"documents": [], "has_more": False},
    }
