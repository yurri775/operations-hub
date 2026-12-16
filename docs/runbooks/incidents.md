# Incident runbook

1. Identify the impacted workflow and start a timeline in UTC. Record impact, owner, mitigation and follow-up.
2. Check `/api/live`, then `/api/ready`. If live is green and ready is `503`, inspect database startup, pool demand and recent changes before restarting the API. Readiness covers PostgreSQL connectivity and Compose startup separately checks migration success.
3. Use the `X-Request-ID` response header to find the matching JSON request event. Inspect route, status, duration and the readiness window. Keep raw documents, identities and credentials out of incident notes.
4. Pause writes before a restore. Capture image revision, Alembic revision, database backup and upload inventory. Verify the isolated recovery environment before restoring traffic.
5. After recovery, check login, request list, document download and workload targets. Record the service recovery time and confirmed recovery point.

## Post-incident review

- Impact, detection and timeline
- Trigger and contributing conditions
- Mitigation and verification evidence
- SLO impact and recovery time
- Preventive actions with an owner, deadline and verification criteria
