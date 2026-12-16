# ADR 002 · Gate startup and preserve the health contract

Application process liveness, PostgreSQL readiness and schema initialization have different failure modes. Preserve `GET /api/health` for current callers, add dedicated signals for process and DB health, and make Compose run Alembic before the API can start. Keep demo seeding explicit at the Compose layer and outside the API container's default command.

Capture API request duration, status, route template and correlation ID in structured logs. The API accepts a lowercase 32-character hexadecimal `X-Request-ID` or generates one, then returns that ID in responses. Exclude query strings and bodies, which can contain customer data. A monitoring deployment can consume these logs and probes without adding a telemetry backend to the default developer path.

Reference [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order).
