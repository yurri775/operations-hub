# Security

Business Operations Hub is a synthetic B2B demonstrator. Compose binds the frontend, API and database to loopback. Keep the example credentials and seed accounts inside disposable local environments. An external deployment requires its own access policy, secret provisioning, retention schedule and review.

## Trust boundaries and controls

| Boundary | Risk | Implemented control and remaining work |
|---|---|---|
| Browser to API | Unauthorized access, session misuse and password guessing | Same-origin proxy, HTTP-only SameSite cookie, Argon2 and API-side role checks. Production settings require a custom signing secret and secure cookies. Plan OIDC, edge login limits and session revocation for external access. |
| Tenant to tenant | Unauthorized access to a request, document, procedure or report | Organization and team scopes in API queries and role checks. Preserve and extend authorization integration tests. Assess row-level security before admitting real tenants. |
| Upload to OCR | Untrusted PDF content and resource consumption | File validation, size checks and review workflow. Evaluate process isolation, page/time budgets, upload scanning and asynchronous processing under a representative workload. |
| API to model and SAP | Third-party data exposure and untrusted model output | Optional credentials are server-side. The synthetic default works without providers. Models suggest values and humans decide. Keep untrusted PDF text separate from behavioral instructions and record provider, purpose and permitted data before enabling real data. |
| Database to reporting | Disclosure of records, attachment metadata or search input | Power BI uses a restricted synthetic projection. Application analytics apply API authorization. Database operator and BI reader credentials have separate purposes. |
| Application to logs and backups | Retention and disclosure of sensitive data | Request events omit URLs with parameters, bodies and headers. Access to audit logs, dumps and profiles requires a defined access and retention policy before using real data. Coordinate deletion of database rows, files, audit events and expired backups. |
| Source to CI | Dependency change, leaked credentials or runner permissions | Read-only workflow token, checkout credential persistence disabled, pinned actions and base images, and smoke checks on a disposable runner. Redacted Gitleaks findings fail the secret scan. Trivy inventories container dependencies and reports vulnerabilities for review. Review a release policy and sign immutable artifacts before publication. |

Use the local incident process for evidence preservation and recovery. Report a suspected vulnerability privately to the repository owner with affected versions and impact, and remove customer or credential material from the report. [Incident runbook](docs/runbooks/incidents.md)

Require review and the backend, frontend, secret scan and Compose smoke checks on protected branches. Restrict changes to CI, migrations and deployment configuration to maintainers. Use protected environments with a separate reviewer for publication and deployment. [GitHub Actions security guidance](https://docs.github.com/en/actions/security-guides/security-hardening-for-github-actions)
