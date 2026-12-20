# Local backup and restore drill

Use two disposable Compose environments with distinct project names. Start from the same commit, use synthetic accounts and keep PostgreSQL and uploads on the same recovery point. Default host ports are fixed, so stop the source stack before starting the target stack. Use Bash for byte-preserving redirection.

On the source stack, record the UTC start time and a known synthetic request and PDF export. Quiesce application writes. Keep PostgreSQL running while taking the database and volume backups.

```bash
set -euo pipefail
umask 077
backup="$(mktemp -d)"
docker compose -p boh-dr-source stop web api
docker compose -p boh-dr-source exec -T db sh -ec \
  'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$backup/database.dump"
docker compose -p boh-dr-source run --rm --no-deps -T --entrypoint tar api \
  -C /app/storage -cf - . > "$backup/uploads.tar"
sha256sum "$backup/database.dump" "$backup/uploads.tar" > "$backup/SHA256SUMS"
docker compose -p boh-dr-source down
```

In the new environment, use the same local configuration with `DEMO_PASSWORD=` in the Compose env file to disable seeding. Use a fresh project name and empty volumes. Check the checksums and restore before starting the application.

```bash
sha256sum -c "$backup/SHA256SUMS"
docker compose -p boh-dr-target up -d --wait db
docker compose -p boh-dr-target exec -T db sh -ec \
  'pg_restore --exit-on-error --no-owner --no-acl -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < "$backup/database.dump"
docker compose -p boh-dr-target run --rm --no-deps -T --entrypoint tar api \
  -C /app/storage -xf - < "$backup/uploads.tar"
docker compose -p boh-dr-target up -d --build
curl --fail --retry 8 --retry-all-errors --retry-max-time 30 --max-time 5 http://127.0.0.1:3000/api/ready
```

Verify the known request and the downloaded PDF checksum against the source. Stop the timer once those checks pass. Record the backup consistency window and which writes were confirmed in the recovery database. The example uses a logical snapshot. Continuous archiving, retention enforcement and point-in-time recovery require a separate design.

To verify a database interruption, run `docker compose -p boh-dr-source stop db` on a disposable running stack. Check that `/api/live` returns 200 and `/api/ready` returns 503. Start `db` and measure time to readiness while verifying that the API container ID stayed the same.

To exercise the migration gate, use a fresh disposable project and a temporary Compose override with `services.initialize.environment.DATABASE_URL` set to `postgresql+psycopg://boh@127.0.0.1:1/boh`. Start that project with both Compose files and verify that the initialization job exits unsuccessfully and neither the API nor the web service runs. Remove that project before starting another test on the same host ports.

For a failed code deployment with a compatible schema, restore the previous image and verify readiness and the business read path. For an incompatible schema, rehearse a coordinated DB and uploads restore before changing the deployment. Alembic downgrade alone cannot recover lost business data.

### Rehearse a rejected release locally

Run the lab with Bash and Docker Compose using a local Docker socket.

```bash
bash infra/release/rehearse-rollback.sh
```

The exercise creates a dedicated Compose project with synthetic accounts and
isolated volumes. It checks that an unhealthy release is rejected, restores
the exact previous image, and compares request and document counts, sampled
IDs, and a PDF checksum. Startup grace periods give each image time to start
before the health check counts failures. The exercise keeps the database
schema constant.
