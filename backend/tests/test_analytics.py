from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import text

from app.models import Document, ServiceRequest
from app.modules.knowledge.demo import seed_knowledge
from tests.conftest import login, make_org
from tests.test_documents import WRONG_TOTAL, upload
from tests.test_knowledge import ask
from tests.test_requests import create, setup_module_data
from tests.test_sap_sales import scenarios


def test_power_bi_demo_view_matches_cockpit_and_excludes_private_data(client, db):
    demo, ids = scenarios(db)
    seed_knowledge(db, demo["org"])
    db.commit()
    login(client, demo["MANAGER"])
    request = ids["SAP SD · Commande non reçue"]
    assert upload(client, WRONG_TOTAL, request_id=request).status_code == 201
    assert ask(client, "Quelle est la durée de la garantie standard ?", request)
    assert ask(client, "Quel est le délai de remboursement international ?") == []

    private = make_org(db, "Organisation réelle")
    private["org"].is_synthetic = False
    private = setup_module_data(db, private)
    login(client, private["MANAGER"])
    create(client, private)
    ask(client, "Quelle est la durée de la garantie standard ?")

    login(client, demo["MANAGER"])
    requests = client.get("/api/requests/stats").json()
    documents = client.get("/api/documents/stats").json()
    searches = client.get("/api/knowledge/stats").json()
    kpis = db.execute(
        text("""
        SELECT count(*) FILTER (WHERE activity_type = 'Demande') AS requests,
               sum(requests_open) AS requests_open,
               sum(requests_overdue) AS requests_overdue,
               sum(documents_blocked) AS documents_blocked,
               count(*) FILTER (WHERE activity_type = 'Recherche') AS searches,
               sum(searches_answered) AS searches_answered,
               avg(search_duration_ms) AS search_time,
               count(DISTINCT sap_order_key) AS sap_orders,
               count(DISTINCT sap_order_key) FILTER (WHERE sap_delivery_overdue) AS sap_delays,
               count(DISTINCT sap_order_key) FILTER (WHERE sap_disputed_invoice) AS sap_disputes
        FROM analytics.demo_activity
    """)
    ).one()
    assert kpis.requests == sum(requests["by_status"].values()) == 3
    assert kpis.requests_open == requests["open"]
    assert kpis.requests_overdue == requests["overdue"]
    assert kpis.documents_blocked == documents["with_blocking"] == 1
    assert kpis.searches == searches["total"] == 2
    assert kpis.searches_answered == searches["answered"] == 1
    assert float(kpis.search_time) == searches["average_duration_ms"]
    assert (kpis.sap_orders, kpis.sap_delays, kpis.sap_disputes) == (
        requests["sap"]["orders"],
        requests["sap"]["deliveries_overdue"],
        requests["sap"]["disputed_invoices"],
    )
    columns = db.execute(text("SELECT * FROM analytics.demo_activity LIMIT 0")).keys()
    assert not {
        "organization_id",
        "request_id",
        "search_id",
        "description",
        "question",
        "account_id",
    }.intersection(columns)


def test_weekly_activity_respects_utc_week_boundaries_date_filters_and_organization(client, db):
    org = setup_module_data(db, make_org(db, "Activité"))
    other = setup_module_data(db, make_org(db, "Activité externe"))
    login(client, org["MANAGER"])
    first = create(client, org)
    second = create(client, org)
    document = upload(client, WRONG_TOTAL, request_id=first["id"]).json()
    login(client, other["MANAGER"])
    foreign = create(client, other)
    db.get(ServiceRequest, UUID(first["id"])).created_at = datetime(2026, 12, 6, 23, 59, tzinfo=UTC)
    db.get(ServiceRequest, UUID(second["id"])).created_at = datetime(2026, 12, 7, tzinfo=UTC)
    db.get(ServiceRequest, UUID(foreign["id"])).created_at = datetime(2026, 12, 7, tzinfo=UTC)
    db.get(Document, UUID(document["id"])).created_at = datetime(2026, 12, 7, tzinfo=UTC)
    db.commit()
    login(client, org["MANAGER"])

    scope = {"date_from": "2026-12-06", "date_to": "2026-12-08"}
    assert client.get("/api/requests/activity", params=scope).json() == [
        {"start": "2026-12-06", "end": "2026-12-06", "count": 1},
        {"start": "2026-12-07", "end": "2026-12-08", "count": 1},
    ]
    assert client.get("/api/documents/activity", params=scope).json() == [
        {"start": "2026-12-06", "end": "2026-12-06", "count": 0},
        {"start": "2026-12-07", "end": "2026-12-08", "count": 1},
    ]
