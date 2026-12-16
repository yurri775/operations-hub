# Repository audit

Baseline commit `20e1d39`. The working tree also contains an active bilingual extraction and Docling experiment. The assessment covers the local application, migration and seed paths, browser proxy, CI and Compose, AI evaluations, analytics SQL and Power BI project.

| Priority | Finding | Consequence | Action |
|---|---|---|---|
| P0 | The database test fixture executes downgrade, upgrade and truncate against the configured URL. | An inherited application URL can destroy data. | Use a separate test DSN, require a loopback disposable test database and validate the effective libpq parameters before connecting. |
| P0 | The Compose shell runs Uvicorn after a failed migration, and downstream startup does not wait for API readiness. | Requests can reach an unusable deployment. | Fail startup on migration failure and gate web startup on readiness. |
| P1 | Upload files and SQL metadata have separate durability and commit boundaries. | A database-only restore loses access to files. Interrupted writes can leave orphans. | Rehearse a quiesced backup and restore, then design reconciliation and shared storage. |
| P1 | Health checks depend on provider construction and have a single dependency-aware result. | A health failure can trigger an unnecessary restart or expose framework errors. | Add separate liveness and readiness, keep the legacy response contract, and handle known dependency failures. |
| P1 | Request logs lack a consistent correlation field. | Operators cannot match client-visible failures to API logs. | Emit bounded structured request logs and return a request ID. |
| P1 | Local login uses application-issued cookie JWTs, with no attempt rate limit or central lifecycle. Production cookie security is configurable. | Public deployment requires stronger authentication and abuse controls. | Require secure cookies in production and plan edge rate limits and OIDC with an actual identity provider. |
| P1 | PostgreSQL organization isolation is predominantly implemented in queries. Changes to joins, linked objects or analytics can cross boundaries. | Tenant disclosure if authorization coverage regresses. | Preserve existing role and organization tests, extend coverage for each new query, and assess database enforcement before onboarding real tenants. |
| P2 | OCR and AI/SAP calls run on request paths. Document evaluation also warms on startup. | CPU spikes and dependency latency can compete with transactional traffic. | Measure workload mixes and pool saturation before moving work to a queue. |
| P2 | CI has lint, typing, integration and browser checks, with no image smoke test. | A container entrypoint or proxy regression can escape CI. | Build and exercise Compose locally on a GitHub runner. |
| P2 | Python dependency ranges and mutable container tags limit reproducibility. | The same commit can build with different upstream inputs. | Resolve and review lockfiles, pin reviewed base image digests, then add scanning and provenance gates. |
| P2 | Views share reporting definitions across the cockpit and Power BI. Knowledge retrieval scans allowed pages lexically. | Growing volume can stress queries and memory. | Capture query plans and access patterns before indexing, incremental materialization or vector migration. |
| P2 | Claimed model results vary by corpus and extractor. Live Claude and Power BI Desktop are external validation tracks. | Demo evidence has limited generalizability. | Retain synthetic evaluation datasets and report dataset, provider, quality, latency and cost separately. |

Risk owners and verification gates are in [ROADMAP.md](ROADMAP.md).
