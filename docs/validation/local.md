# Local validation

The branch starts from `20e1d39` and includes pre-existing bilingual extraction changes from the working tree. Experiments use disposable synthetic data, loopback ports and the mock AI provider.

| Check | Result |
|---|---|
| Initial backend suite on isolated Windows PostgreSQL | `python -m pytest -q`: 105 passed, one OCR test skipped. |
| Backend after adding operational contract coverage | `python -m pytest -q -rs`: 109 passed, one OCR test skipped on Windows because Tesseract was absent. The first run of the four new tests caught an incorrect expectation for the existing AI provider identifier. The rerun verified the corrected contract. |
| Backend static checks | Ruff lint and format passed across 77 files. Strict mypy passed across 57 application files. |
| Destructive test guard | `pytest --collect-only` rejected a loopback URL pointed at the application database before collecting tests. |
| Frontend static checks | ESLint and TypeScript passed on Node 22.16.0 after the font change. |
| Browser workflows | Playwright passed all five workflows in 1.7 minutes against isolated development servers and a fresh synthetic `boh_e2e` database. |
| Compose startup | Built the pinned Python and Node images in WSL. The migration service exited successfully, both API and frontend ran as UID 1000, and the proxy served the readiness response. The migration service and API used the same image ID. |
| Database availability | During a controlled PostgreSQL stop, liveness returned HTTP 200 and readiness returned HTTP 503. The same API container recovered readiness 1.677 seconds after initiating the database restart. |
| Backup and recovery point | Quiesced the application and captured a logical PostgreSQL dump and a tar archive of uploads in 1.662 seconds. Restored both in a fresh Compose project. After 19.722 seconds, the request and document counts and sampled IDs matched, and the same PDF matched byte-for-byte by SHA-256. The source contained 63 requests and 10 documents. |
| Failed migration | In a separate Compose project, an invalid database URI in the initialization job caused startup to fail. The API and frontend stayed stopped. |
| Request queue benchmark | k6 passed the three queue latency, error and response checks and the request-count threshold. 56 authenticated requests, no errors and P95 118.02 ms. See [measurements and hardware](../benchmarks/README.md). |
| Existing Git history | Gitleaks 8.30.0 scanned five commits with no findings, with redaction enabled. The CI job repeats this check with full checkout history. |
| npm dependency audit | `npm audit --omit=dev --json` reported two findings, moderate for Next.js and high for transitive PostCSS. npm proposed a major Next.js upgrade. The full install audit reported nine findings including development dependencies. |
| API image inventory and scan | Trivy 0.77.0 produced a CycloneDX 1.7 SBOM with 214 components. The scan reported one critical finding in Debian's `libxml2` (`CVE-2026-6653`) and 89 high findings. The local scan did not list a fixed version for the critical finding. These findings require review before release. |
| Web image inventory and scan | The initial image contained npm and its critical `cross-spawn` finding (`CVE-2026-137199`). After removing the unused npm CLI from the runtime, a fresh Compose smoke passed and Trivy verified that finding was gone. The final CycloneDX SBOM had 52 components, down from 248. The final scan reported two high and two moderate findings. |
| Published GitHub CI | The existing pipeline succeeded at the published baseline commit. The changed workflow was parsed locally and its main commands were exercised in the local environment. [Published commit checks](https://github.com/yurri775/operations-hub/commit/20e1d3958d4558dd97782b5657587eec2dea6502) |

The original container build retried the external Inter font fetch. The branch now self-hosts the same family through a lockfile dependency. A first runtime probe hit a connection reset while Next.js was starting, so CI retries the smoke probe within a 30-second budget. The first combined benchmark and recovery invocation stopped before changing data because Bash could not directly source the Windows CRLF environment file. The rerun normalized CRLF in the test harness and completed both drills. [Fontsource Inter package](https://www.npmjs.com/package/%40fontsource-variable/inter)

## Docker rollback rehearsal

On the Operations Hub foundation commit, the first two runs of
`bash infra/release/rehearse-rollback.sh` built the locked Python image but
ended before the healthy baseline. Readiness connections were refused while
the API was starting. Adding a startup grace period let the baseline and the
restored image complete startup.

With Docker Compose 2.40.3 under WSL, the unhealthy candidate returned 200
for liveness and 503 for readiness. The lab restored the exact stable image.
The PostgreSQL and initializer container IDs stayed the same, and the request
and document counts, sampled IDs, and PDF digest matched. Recovery took
17.839 seconds from the start of rollback, or 41.662 seconds from the
candidate attempt including detection. The lab used synthetic data on one
machine and did not roll back a database migration.
