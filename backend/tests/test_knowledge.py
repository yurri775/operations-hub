from datetime import UTC, datetime

import pytest
from fpdf import FPDF
from sqlalchemy import select

from app.models import AuditLog, KnowledgeDocument, KnowledgeSearch, Role
from app.modules.knowledge.demo import evaluate_demo, seed_knowledge
from tests.conftest import login, make_org
from tests.test_requests import accept, create, setup_module_data


def ask(client, question, request_id=None):
    response = client.post("/api/knowledge/ask", json={"question": question, "request_id": request_id})
    assert response.status_code == 200, response.text
    return response.json()["sources"]


def procedure_pdf():
    pdf = FPDF()
    pdf.set_font("Helvetica", size=12)
    for text in (
        "Cette procédure présente les horaires du guichet des partenaires.",
        "Le code de coordination azur est attribué au guichet par le responsable.",
    ):
        pdf.add_page()
        pdf.multi_cell(0, 10, text)
    return bytes(pdf.output())


def upload(client, visibility="MANAGEMENT", data=None):
    return client.post(
        "/api/knowledge/documents",
        data={"title": "Procédure du guichet", "visibility": visibility},
        files={"file": ("procedure.pdf", procedure_pdf() if data is None else data, "application/pdf")},
    )


def test_knowledge_demo_sources_and_abstention(client, db):
    org = make_org(db)
    seed_knowledge(db, org["org"])
    seed_knowledge(db, org["org"])
    db.commit()
    assert len(list(db.scalars(select(KnowledgeDocument)))) == 4
    login(client, org["AGENT"])

    sources = ask(client, "Quelle est la durée de la garantie standard ?")
    assert len(sources) == 1
    assert sources[0]["title"] == "Guide des demandes de garantie"
    assert sources[0]["page"] == 1
    assert "24 mois" in sources[0]["excerpt"]
    assert ask(client, "Quel est le délai de remboursement international ?") == []
    assert ask(client, "Comment faire une escalade de niveau orange ?") == []


@pytest.mark.parametrize(
    "role, expected", [(Role.ADMIN, 201), (Role.MANAGER, 201), (Role.AGENT, 403), (Role.VIEWER, 403)]
)
def test_knowledge_import_permissions(client, db, role, expected):
    login(client, make_org(db)[role])
    assert upload(client).status_code == expected


def test_knowledge_import_page_visibility_and_audit(client, db):
    org = make_org(db)
    other = make_org(db, "Organisation externe")
    login(client, org["MANAGER"])
    assert upload(client, data=b"texte").status_code == 415
    assert upload(client, data=b"%PDF-1.7\nilllisible").status_code == 422
    imported = upload(client)
    assert imported.status_code == 201, imported.text
    assert imported.json()["page_count"] == 2
    question = "Quel est le code de coordination azur ?"
    sources = ask(client, question)
    assert [(source["document_id"], source["page"]) for source in sources] == [(imported.json()["id"], 2)]
    audit = db.scalar(select(AuditLog).where(AuditLog.action == "knowledge.imported"))
    assert audit.details == {"visibility": "MANAGEMENT"}
    assert audit.entity_id == imported.json()["id"]

    login(client, org["AGENT"])
    assert ask(client, question) == []
    login(client, org["ADMIN"])
    assert upload(client, "ORGANIZATION").status_code == 201
    login(client, other["ADMIN"])
    assert ask(client, question) == []
    login(client, org["VIEWER"])
    assert len(ask(client, question)) == 1


def test_knowledge_evaluation_permissions_and_results(client, db):
    org = make_org(db)
    assert client.post("/api/knowledge/ask", json={"question": "Une question"}).status_code == 401
    login(client, org["AGENT"])
    assert client.get("/api/knowledge/evaluation").status_code == 403
    login(client, org["MANAGER"])
    response = client.get("/api/knowledge/evaluation")
    assert response.status_code == 200
    cases = response.json()
    assert cases == evaluate_demo()
    assert all(case["passed"] for case in cases), cases


def test_knowledge_stats_capture_outcomes_and_request_context(client, db):
    ctx = setup_module_data(db, make_org(db))
    seed_knowledge(db, ctx["org"])
    db.commit()
    login(client, ctx["MANAGER"])
    request = accept(client, create(client, ctx))
    endpoint = "/api/knowledge/stats"
    empty = {"total": 0, "answered": 0, "abstained": 0, "average_duration_ms": None}
    assert client.get(endpoint).json() == empty
    client.get("/api/knowledge/evaluation")
    assert client.get(endpoint).json() == empty

    assert ask(client, "Quelle est la durée de la garantie standard ?", request["id"])
    assert ask(client, "Quel est le délai de remboursement international ?") == []
    results = {row.answered: row for row in db.scalars(select(KnowledgeSearch))}
    results[True].created_at = datetime(2026, 6, 3, 23, 59, tzinfo=UTC)
    results[True].duration_ms = 25
    results[False].created_at = datetime(2026, 6, 4, tzinfo=UTC)
    results[False].duration_ms = 36
    db.commit()
    assert (
        client.patch(
            f"/api/requests/{request['id']}", json={"team_id": str(ctx["teams"]["SALES"].id)}
        ).status_code
        == 200
    )

    assert client.get(endpoint).json() == {
        "total": 2,
        "answered": 1,
        "abstained": 1,
        "average_duration_ms": 30.5,
    }
    only_answer = {"total": 1, "answered": 1, "abstained": 0, "average_duration_ms": 25}
    assert (
        client.get(endpoint, params={"date_from": "2026-06-03", "date_to": "2026-06-03"}).json()
        == only_answer
    )
    assert (
        client.get(
            endpoint, params={"team_id": request["team"]["id"], "category_id": request["category"]["id"]}
        ).json()
        == only_answer
    )
    assert client.get(endpoint, params={"team_id": str(ctx["teams"]["SALES"].id)}).json() == empty

    login(client, ctx["AGENT"])
    assert client.get(endpoint).status_code == 403
    payload = {"question": "Comment valider une facture ?", "request_id": request["id"]}
    assert client.post("/api/knowledge/ask", json=payload).status_code == 404
    other = make_org(db, "Organisation externe")
    login(client, other["ADMIN"])
    assert client.get(endpoint).json() == empty
    assert client.post("/api/knowledge/ask", json=payload).status_code == 404
