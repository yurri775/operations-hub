# Implementation status

The local engineering foundation builds on the existing FastAPI, Next.js and PostgreSQL modules. The current [audit](AUDIT.md) identifies deployment, data durability and operational priorities. [Validation evidence](docs/validation/local.md) records commands and outcomes for this branch.

| Area | Status |
|---|---|
| Architecture | Current and target architecture, C4 views, module dependencies, ADRs, migration plan, debt priorities and risk register. |
| API | Dedicated liveness and PostgreSQL readiness routes, preserved healthy legacy response, request correlation and structured request events. Production requires secure session cookies. |
| Runtime and delivery | Migration-gated Compose startup, non-root multi-stage images, pinned base and scanner images, and read-only GitHub Actions permissions. CI adds test artifacts, a container smoke job with a DB interruption check, Gitleaks history scanning and Trivy vulnerability reports and CycloneDX SBOMs. |
| Operations | Draft SLOs, incident and database/upload recovery runbooks, and a measured loopback k6 baseline. Local drills verified a database interruption, complete restore of the synthetic dataset and a sampled PDF, and migration failure blocking startup. |
| Kubernetes lab | Installed the Helm chart on kind and verified login, requests and PDF download through the web service after API pod replacement and after rollback from an unready candidate. [Runbook](docs/runbooks/kind.md) |
| GitOps | Argo CD deployed the Helm chart from a local Git fixture, automatically repaired replica drift and reconciled a Git revert. The GitHub-backed Application pins the verified chart revision. |
| External deployment | Azure Terraform, progressive rollout and published signed artifacts are roadmap work. Shared upload storage and identity integration precede a multi-replica deployment. |
| Telemetry | Structured logs and probes, Prometheus collection of Kubernetes replica metrics, a Grafana dashboard and an API availability alert on kind. |
| Data and AI | Existing analytics SQL, synthetic reporting, lexical retrieval, provider abstraction and human review are documented. Benchmarking additional models and materializing incremental data pipelines depend on workload requirements. |

Existing product screenshots illustrate the [request queue](docs/screenshots/demandes-liste.jpg), [document review](docs/screenshots/documents-extraction.jpg) and [operational dashboard](docs/screenshots/pilotage.jpg). See the [roadmap](ROADMAP.md) for phase gates and outstanding rollout requirements.
