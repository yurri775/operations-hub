# Engineering roadmap

| Phase | Deliverable | Exit evidence |
|---|---|---|
| 1 · Local foundation | Safe database test target, deterministic startup, health contracts, request logs and Compose verification. | Disposable database suite, frontend checks and migration failure/recovery evidence. |
| 2 · Recovery and workload | Quiesced backup of PostgreSQL and uploads, restore into a fresh environment, synthetic read-path benchmark. | Restore manifest and file checksums, measured recovery time, latency and throughput report with environment limits. |
| 3 · Release controls | Lock Python dependencies, review scanner findings and SBOMs, and attest immutable artifacts. | Repeatable builds, reviewed vulnerability policy and protected release environment. |
| 4 · Operated platform | Shared upload storage, OIDC, edge rate limits, telemetry exporter and service-level dashboards. | Identity and authorization tests, measured capacity and recovery targets, application and dependency signals. |
| 5 · Cloud option | Design Azure network, identity, registry, secrets and PostgreSQL modules. Choose AKS if a cluster is needed to exercise a funded deployment requirement. | Local Terraform validation and pricing assumptions, followed by a separately approved plan and rollback drill. |

For rollout, test a snapshot of the previous release before changing the database schema. Deploy backward-compatible schema expansion first, then the new application. When a migration is incompatible with the previous image, stop writes and plan an explicit data conversion or coordinated restore. Keep the existing browser API and local developer Compose workflow during the migration.

## Risk register

| Risk | Owner | Mitigation or gate |
|---|---|---|
| Invalid restore pairs DB metadata with missing or stale PDFs | Platform and data owners | Quiesce writes before capture, package DB and uploads as a single recovery point, verify both on restore. |
| Multiple replicas mount different upload data | Platform | Keep a single API instance until the storage contract and migration are proven. |
| OCR or a provider outage increases API saturation | API and SRE | Measure by route and workload, then isolate compute or set a concurrency budget. |
| Cross-organization data access | API and security | Authorization matrix and tests for each new resource or relationship. |
| Model output affects business state without review | Product and AI | Keep the existing review workflow and structured validation. Use synthetic evaluation before expanding provider scope. |
| External costs or publication | Repository owner | Separate approvals for registry publication, cloud plans and provisioning. |
