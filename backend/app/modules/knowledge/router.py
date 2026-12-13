import uuid
from time import perf_counter_ns
from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy import func, select

from app.audit import log_action
from app.config import get_settings
from app.deps import CurrentUser, DbSession, require_roles
from app.models import KnowledgeDocument, KnowledgeSearch, KnowledgeVisibility, Role, ServiceRequest, User
from app.modules.analytics import SEARCH_FACT
from app.modules.documents.service import check_pdf
from app.modules.documents.text import TextExtractionError, extract_text
from app.modules.knowledge.demo import evaluate_demo
from app.modules.knowledge.search import SourceDocument, search
from app.modules.reporting import ReportScope
from app.modules.requests.rules import visible

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])
Management = Annotated[User, Depends(require_roles(Role.ADMIN, Role.MANAGER))]


class Question(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]
    request_id: uuid.UUID | None = None


class SourceOut(BaseModel):
    document_id: str
    title: str
    page: int
    excerpt: str


class Answer(BaseModel):
    sources: list[SourceOut]


class KnowledgeStats(BaseModel):
    total: int
    answered: int
    abstained: int
    average_duration_ms: float | None


class DocumentOut(BaseModel):
    id: str
    title: str
    visibility: KnowledgeVisibility
    page_count: int


@router.post("/ask", response_model=Answer)
def ask(body: Question, user: CurrentUser, db: DbSession) -> Answer:
    request = None
    if body.request_id is not None:
        request = db.scalar(visible(select(ServiceRequest).where(ServiceRequest.id == body.request_id), user))
        if request is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Demande introuvable.")

    stmt = select(KnowledgeDocument).where(KnowledgeDocument.organization_id == user.organization_id)
    if user.role not in (Role.ADMIN, Role.MANAGER):
        stmt = stmt.where(KnowledgeDocument.visibility == KnowledgeVisibility.ORGANIZATION)
    stmt = stmt.order_by(KnowledgeDocument.id).execution_options(yield_per=20)
    started = perf_counter_ns()
    documents = (SourceDocument(str(doc.id), doc.title, doc.pages) for doc in db.scalars(stmt))
    result = Answer(
        sources=[
            SourceOut(document_id=c.document.key, title=c.document.title, page=c.page, excerpt=c.excerpt)
            for c in search(body.question, documents)
        ]
    )
    db.add(
        KnowledgeSearch(
            organization_id=user.organization_id,
            team_id=request.team_id if request else None,
            category_id=request.category_id if request else None,
            answered=bool(result.sources),
            duration_ms=round((perf_counter_ns() - started) / 1_000_000),
        )
    )
    db.commit()
    return result


@router.get("/stats", response_model=KnowledgeStats)
def stats(user: Management, db: DbSession, scope: ReportScope) -> KnowledgeStats:
    fields = SEARCH_FACT.c
    stmt = select(
        func.count(),
        func.count().filter(fields.answered),
        func.avg(fields.duration_ms),
    ).where(fields.organization_id == user.organization_id)
    stmt = scope.by_date(stmt, fields.created_at)
    if scope.team_id:
        stmt = stmt.where(fields.team_id == scope.team_id)
    if scope.category_id:
        stmt = stmt.where(fields.category_id == scope.category_id)
    total, answered, duration = db.execute(stmt).one()
    return KnowledgeStats(
        total=total, answered=answered, abstained=total - answered, average_duration_ms=duration
    )


@router.post("/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def import_document(
    user: Management,
    db: DbSession,
    file: UploadFile,
    title: Annotated[str, Form(min_length=1, max_length=200)],
    visibility: Annotated[KnowledgeVisibility, Form()],
) -> DocumentOut:
    title = title.strip()
    if not title:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Indiquez le titre du document.")
    data = file.file.read(get_settings().max_upload_mb * 1024 * 1024 + 1)
    check_pdf(data)
    try:
        extracted = extract_text(data)
    except TextExtractionError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    pages = [page.replace("\x00", "").strip() for page in extracted.text.split("\n\f\n")]
    if not any(pages):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Aucun texte lisible dans ce PDF.")
    document = KnowledgeDocument(
        organization_id=user.organization_id,
        uploaded_by_id=user.id,
        title=title,
        visibility=visibility,
        pages=pages,
    )
    db.add(document)
    db.flush()
    log_action(db, "knowledge.imported", "knowledge_document", document.id, actor=user, visibility=visibility)
    result = DocumentOut(id=str(document.id), title=title, visibility=visibility, page_count=len(pages))
    db.commit()
    return result


@router.get("/evaluation")
def evaluate(user: Management) -> list[dict[str, str | bool | int | None]]:
    return evaluate_demo()
