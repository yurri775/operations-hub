"""Vues partagées du cockpit et export Power BI pour la démonstration."""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA analytics")
    op.execute("""
        CREATE VIEW analytics.fact_request AS
        WITH request_state AS (
            SELECT r.id AS request_id, r.organization_id, r.team_id, r.category_id, r.created_at,
                   r.status, r.assignee_id, r.due_response_at, r.due_resolution_at,
                   r.first_response_at, r.resolved_at, s.id AS sap_order_id,
                   r.status IN ('NEW', 'CLASSIFIED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_INFO') AS is_open,
                   COALESCE(s.delivered_on IS NULL
                       AND s.promised_on < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, false)
                       AS sap_delivery_overdue,
                   COALESCE(s.invoice_number IS NOT NULL AND s.billing_disputed, false)
                       AS sap_disputed_invoice
            FROM public.requests r
            LEFT JOIN public.sap_sales_orders s
              ON s.id = r.sap_order_id
             AND s.organization_id = r.organization_id AND s.account_id = r.account_id
        )
        SELECT request_id, organization_id, team_id, category_id, created_at, status, is_open,
               is_open AND assignee_id IS NULL AS is_unassigned,
               is_open AND COALESCE(due_resolution_at < CURRENT_TIMESTAMP
                   OR (first_response_at IS NULL AND due_response_at < CURRENT_TIMESTAMP), false)
                   AS is_overdue,
               COALESCE(resolved_at >= CURRENT_TIMESTAMP - INTERVAL '168 hours', false) AS resolved_recently,
               sap_order_id, sap_delivery_overdue, sap_disputed_invoice
        FROM request_state
    """)
    op.execute("""
        CREATE VIEW analytics.fact_document AS
        SELECT d.id AS document_id, d.organization_id, r.team_id, r.category_id, d.created_at, d.status,
               d.status = 'TO_REVIEW' AND EXISTS (
                   SELECT 1 FROM public.anomalies a WHERE a.document_id = d.id AND a.severity = 'BLOCKING'
               ) AS has_blocking
        FROM public.documents d
        LEFT JOIN public.requests r ON r.id = d.request_id AND r.organization_id = d.organization_id
    """)
    op.execute("""
        CREATE VIEW analytics.fact_search AS
        SELECT id AS search_id, organization_id, team_id, category_id, created_at, answered, duration_ms
        FROM public.knowledge_searches
    """)
    op.execute("""
        CREATE VIEW analytics.demo_activity AS
        WITH activity AS (
            SELECT organization_id, team_id, category_id, created_at,
                   'Demande' AS activity_type, status,
                   is_open::integer AS requests_open, is_overdue::integer AS requests_overdue,
                   resolved_recently::integer AS requests_resolved_recently,
                   is_unassigned::integer AS requests_unassigned,
                   0 AS documents_blocked, 0 AS searches_answered, NULL::integer AS search_duration_ms,
                   sap_order_id::text AS sap_order_key, sap_delivery_overdue, sap_disputed_invoice
            FROM analytics.fact_request
            UNION ALL
            SELECT organization_id, team_id, category_id, created_at, 'Document', status,
                   0, 0, 0, 0, has_blocking::integer, 0, NULL::integer, NULL::text, false, false
            FROM analytics.fact_document
            UNION ALL
            SELECT organization_id, team_id, category_id, created_at, 'Recherche',
                   CASE WHEN answered THEN 'ANSWERED' ELSE 'ABSTAINED' END,
                   0, 0, 0, 0, 0, answered::integer, duration_ms, NULL::text, false, false
            FROM analytics.fact_search
        )
        SELECT (a.created_at AT TIME ZONE 'UTC')::date AS activity_date,
               COALESCE(t.name, 'Sans équipe') AS team,
               COALESCE(c.name, 'Sans catégorie') AS category,
               a.activity_type, a.status,
               a.requests_open, a.requests_overdue, a.requests_resolved_recently, a.requests_unassigned,
               a.documents_blocked, a.searches_answered, a.search_duration_ms,
               a.sap_order_key, a.sap_delivery_overdue, a.sap_disputed_invoice
        FROM activity a
        JOIN public.organizations o ON o.id = a.organization_id AND o.is_synthetic
        LEFT JOIN public.teams t ON t.id = a.team_id AND t.organization_id = a.organization_id
        LEFT JOIN public.categories c ON c.id = a.category_id AND c.organization_id = a.organization_id
    """)


def downgrade() -> None:
    for view in ("demo_activity", "fact_search", "fact_document", "fact_request"):
        op.execute(f"DROP VIEW analytics.{view}")
    op.execute("DROP SCHEMA analytics")
