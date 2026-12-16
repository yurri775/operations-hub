import threading
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as DatabasePoolTimeout

from app.ai import get_triage_provider
from app.config import get_settings
from app.deps import DbSession
from app.modules.admin.router import router as admin_router
from app.modules.auth.router import router as auth_router
from app.modules.documents.router import router as documents_router
from app.modules.documents.router import warm_quality_reports
from app.modules.knowledge.router import router as knowledge_router
from app.modules.requests.router import router as requests_router
from app.modules.sap_sandbox import router as sap_sandbox_router
from app.observability import REQUEST_ID, RequestContextMiddleware
from app.schemas import HealthOut


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # L'évaluation hors-ligne de l'extraction est longue (OCR) : on la calcule en tâche de fond
    # dès le démarrage pour que la page « Qualité de l'extraction » réponde immédiatement.
    if get_settings().warm_document_quality:
        threading.Thread(target=warm_quality_reports, name="warm-quality", daemon=True).start()
    yield


app = FastAPI(
    title="Business Operations Hub API",
    version="0.2.0",
    description="Opérations B2B : demandes, documents, connaissance, pilotage. Données synthétiques.",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
    lifespan=lifespan,
)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(requests_router)
app.include_router(documents_router)
app.include_router(knowledge_router)
app.include_router(sap_sandbox_router)
app.add_middleware(RequestContextMiddleware)


@app.exception_handler(Exception)
async def unhandled_error(request: Request, exc: Exception) -> PlainTextResponse:
    # Starlette's server error handler runs outside the request middleware.
    return PlainTextResponse(
        "Internal Server Error",
        status_code=500,
        headers={REQUEST_ID: request.state.request_id},
    )


@app.get("/api/live", tags=["system"])
async def live() -> dict[str, str]:
    return {"status": "ok"}


def database_available(db: DbSession) -> bool:
    try:
        db.execute(text("SELECT 1"))
    except (OperationalError, DatabasePoolTimeout):
        return False
    return True


@app.get("/api/ready", tags=["system"], responses={503: {"description": "Database unavailable"}})
def ready(db: DbSession, response: Response) -> dict[str, str]:
    if not database_available(db):
        response.status_code = 503
        return {"status": "unavailable", "database": "unavailable"}
    return {"status": "ok", "database": "ok"}


@app.get(
    "/api/health",
    response_model=HealthOut,
    tags=["system"],
    responses={503: {"description": "Database unavailable", "model": HealthOut}},
)
def health(db: DbSession, response: Response) -> HealthOut:
    ai_provider = get_triage_provider().name
    if not database_available(db):
        response.status_code = 503
        return HealthOut(status="unavailable", database="unavailable", ai_provider=ai_provider)
    return HealthOut(status="ok", database="ok", ai_provider=ai_provider)
