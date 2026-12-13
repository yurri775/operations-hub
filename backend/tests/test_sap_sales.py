from sqlalchemy import select

from app.models import Account, AccountTier, AccountType, ServiceRequest
from app.seed_sap import seed_sap
from tests.conftest import login, make_org
from tests.test_requests import create, setup_module_data


def scenarios(db):
    ctx = setup_module_data(db, make_org(db))
    org = ctx["org"]
    for name in ("Atelier Morel SARL", "Batiservices Ouest"):
        db.add(
            Account(
                organization_id=org.id,
                name=name,
                type=AccountType.CUSTOMER,
                tier=AccountTier.STANDARD,
                is_synthetic=True,
            )
        )
    db.flush()
    assert seed_sap(db, org) == 3
    assert seed_sap(db, org) == 0
    db.commit()
    request_ids = {
        title: str(request_id)
        for title, request_id in db.execute(select(ServiceRequest.title, ServiceRequest.id))
    }
    return ctx, request_ids


def test_sap_demo_flow_kpis_and_scope(client, db):
    ctx, ids = scenarios(db)
    login(client, ctx["MANAGER"])
    late = client.get(f"/api/requests/{ids['SAP SD · Commande non reçue']}").json()
    order = late["sap_flow"]["order"]
    assert order["order_number"] == "0000052001"
    assert order["delivery_overdue"] is True
    assert order["invoice_number"] is None
    assert late["events"][-1]["event_type"] == "sap_order_changed"
    disputed = client.get(f"/api/requests/{ids['SAP SD · Facture contestée']}").json()["sap_flow"]["order"]
    assert disputed["delivered_on"] is not None
    assert disputed["billing_disputed"] is True
    assert client.get("/api/requests/stats").json()["sap"] == {
        "orders": 3,
        "deliveries_overdue": 1,
        "disputed_invoices": 1,
    }
    assert client.get("/api/requests/stats", params={"category_id": late["category"]["id"]}).json()[
        "sap"
    ] == {
        "orders": 1,
        "deliveries_overdue": 1,
        "disputed_invoices": 0,
    }
    login(client, ctx["AGENT"])
    assert client.get("/api/requests/stats").json()["sap"]["orders"] == 1
    assert client.get(f"/api/requests/{ids['SAP SD · Facture contestée']}").status_code == 404


def test_sap_link_checks_account_and_role_and_counts_order_once(client, db):
    ctx, ids = scenarios(db)
    login(client, ctx["MANAGER"])
    request_id = ids["SAP SD · Copie de facture"]
    endpoint = f"/api/requests/{request_id}/sap-order"
    assert client.put(endpoint, json={"order_number": "52001"}).status_code == 422
    assert client.put(endpoint, json={"order_number": "0000052002"}).status_code == 404
    response = client.put(endpoint, json={"order_number": "0000052001"})
    assert response.status_code == 200, response.text
    assert response.json()["events"][-1]["old_value"] == "0000052003"
    assert response.json()["sap_flow"]["order"]["order_number"] == "0000052001"
    assert client.get("/api/requests/stats").json()["sap"]["orders"] == 2
    repeat = client.put(endpoint, json={"order_number": "0000052001"}).json()
    assert repeat["events"] == response.json()["events"]

    other_account = create(client, ctx)
    assert (
        client.put(
            f"/api/requests/{other_account['id']}/sap-order", json={"order_number": "0000052001"}
        ).status_code
        == 404
    )
    assert client.put(endpoint, json={"order_number": None}).json()["sap_flow"]["order"] is None
    login(client, ctx["VIEWER"])
    assert client.put(endpoint, json={"order_number": "0000052001"}).status_code == 403
    assert client.get(f"/api/requests/{request_id}").json()["sap_flow"]["available_order_numbers"] == []

    foreign = make_org(db, "Organisation externe")
    login(client, foreign["ADMIN"])
    assert client.get("/api/requests/stats").json()["sap"]["orders"] == 0
    assert client.put(endpoint, json={"order_number": "0000052001"}).status_code == 404
