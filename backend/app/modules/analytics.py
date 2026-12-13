"""Colonnes des vues analytiques créées par la migration 0007."""

from sqlalchemy import Boolean, DateTime, Integer, String, Uuid, column, table

REQUEST_FACT = table(
    "fact_request",
    column("request_id", Uuid),
    column("organization_id", Uuid),
    column("team_id", Uuid),
    column("status", String),
    column("is_open", Boolean),
    column("is_unassigned", Boolean),
    column("is_overdue", Boolean),
    column("resolved_recently", Boolean),
    column("sap_order_id", Uuid),
    column("sap_delivery_overdue", Boolean),
    column("sap_disputed_invoice", Boolean),
    schema="analytics",
)

DOCUMENT_FACT = table(
    "fact_document",
    column("document_id", Uuid),
    column("status", String),
    column("has_blocking", Boolean),
    schema="analytics",
)

SEARCH_FACT = table(
    "fact_search",
    column("organization_id", Uuid),
    column("team_id", Uuid),
    column("category_id", Uuid),
    column("created_at", DateTime(timezone=True)),
    column("answered", Boolean),
    column("duration_ms", Integer),
    schema="analytics",
)
