#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "$0")/../.." && pwd)"
docker_host="${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' "$(docker context show)")}"
case "$docker_host" in
    unix:///*) ;;
    *) printf 'Use a local Docker Unix socket for this exercise.\n' >&2; exit 1 ;;
esac
docker_cli=(env -u DOCKER_CONTEXT -u DOCKER_HOST docker --host "$docker_host")

scratch="$(mktemp -d)"
lab_id="$(basename "$scratch" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9')"
project="boh-rollout-$lab_id"
stable="$project:stable"
candidate="$project:candidate"
lab_env="$scratch/lab.env"
override="$scratch/compose.yml"
candidate_context="$scratch/candidate"

compose() {
    local api_image="$1"
    local start_period=30s
    if [[ "$api_image" = "$candidate" ]]; then
        start_period=8s
    fi
    shift
    BOH_LAB_ENV="$lab_env" BOH_STABLE_IMAGE="$stable" BOH_API_IMAGE="$api_image" \
        BOH_LAB_START_PERIOD="$start_period" \
        POSTGRES_USER=boh POSTGRES_PASSWORD=boh POSTGRES_DB=boh \
        "${docker_cli[@]}" compose --env-file "$lab_env" --project-name "$project" \
        -f "$repo_root/docker-compose.yml" -f "$override" "$@"
}

cleanup() {
    if [[ "$1" != 0 ]]; then
        compose "$stable" logs --tail 50 api initialize >&2 || true
    fi
    compose "$stable" down --volumes >&2 || true
    "${docker_cli[@]}" image rm "$stable" "$candidate" >/dev/null 2>&1 || true
    rm -f -- "$lab_env" "$override" "$candidate_context/Dockerfile" "$candidate_context/rollout_failure.py"
    rmdir -- "$candidate_context" "$scratch"
}

mkdir -- "$candidate_context"
trap 'cleanup $?' EXIT

cat > "$lab_env" <<'ENV'
APP_ENV=development
AI_PROVIDER=mock
DEMO_PROFILE=generic
DEMO_PASSWORD=local-rollout-synthetic-only
WARM_DOCUMENT_QUALITY=false
ENV

cat > "$override" <<'YAML'
services:
  db:
    ports: !reset []
  initialize:
    image: ${BOH_STABLE_IMAGE:?}
    env_file: !override
      - ${BOH_LAB_ENV:?}
  api:
    image: ${BOH_API_IMAGE:?}
    env_file: !override
      - ${BOH_LAB_ENV:?}
    ports: !reset []
    pull_policy: never
    healthcheck:
      interval: 1s
      timeout: 2s
      retries: 5
      start_period: ${BOH_LAB_START_PERIOD:?}
YAML

cat > "$candidate_context/Dockerfile" <<DOCKERFILE
FROM $stable
COPY rollout_failure.py /app/rollout_failure.py
CMD ["uvicorn", "rollout_failure:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
DOCKERFILE

cat > "$candidate_context/rollout_failure.py" <<'PY'
from fastapi import FastAPI, Response

app = FastAPI()


@app.get("/api/live")
def live() -> Response:
    return Response(status_code=200)


@app.get("/api/ready")
def unavailable_release() -> Response:
    return Response(status_code=503)
PY

snapshot() {
    compose "$stable" exec -T api python - <<'PY'
import hashlib
import http.cookiejar
import json
import os
import urllib.request

origin = "http://127.0.0.1:8000/api"
client = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
)
login = urllib.request.Request(
    origin + "/auth/login",
    data=json.dumps(
        {"email": "admin@example.com", "password": os.environ["DEMO_PASSWORD"]}
    ).encode(),
    headers={"Content-Type": "application/json"},
)
with client.open(login, timeout=5) as response:
    assert response.status == 200
with client.open(origin + "/requests", timeout=5) as response:
    requests = json.load(response)
with client.open(origin + "/documents", timeout=5) as response:
    documents = json.load(response)
request_id = min(item["id"] for item in requests["items"])
document_id = min(item["id"] for item in documents["items"])
with client.open(f"{origin}/documents/{document_id}/file", timeout=5) as response:
    data = response.read()
assert data.startswith(b"%PDF-")
print(json.dumps({
    "requests": requests["total"],
    "documents": documents["total"],
    "request_id": request_id,
    "document_id": document_id,
    "pdf_sha256": hashlib.sha256(data).hexdigest(),
}, sort_keys=True))
PY
}

http_status() {
    "${docker_cli[@]}" exec -i "$1" python - "$2" <<'PY'
import sys
from urllib.error import HTTPError
from urllib.request import urlopen

try:
    with urlopen(f"http://127.0.0.1:8000/api/{sys.argv[1]}", timeout=3) as response:
        print(response.status)
except HTTPError as error:
    print(error.code)
PY
}

compose "$stable" config --quiet
compose "$stable" build api
"${docker_cli[@]}" build --tag "$candidate" "$candidate_context" >&2
compose "$stable" up --detach --no-build --wait --wait-timeout 90 api
stable_id="$("${docker_cli[@]}" image inspect --format '{{.Id}}' "$stable")"
candidate_id="$("${docker_cli[@]}" image inspect --format '{{.Id}}' "$candidate")"
test "$candidate_id" != "$stable_id"
db_before="$(compose "$stable" ps --quiet db)"
initializer_before="$(compose "$stable" ps --all --quiet initialize)"
before="$(snapshot)"

incident_started="$(date +%s%3N)"
if compose "$candidate" up --detach --no-build --no-deps --force-recreate \
    --wait --wait-timeout 35 api; then
    printf 'The rollout gate accepted the deliberately unhealthy release.\n' >&2
    exit 1
fi

bad_container="$(compose "$candidate" ps --all --quiet api)"
test "$("${docker_cli[@]}" inspect --format '{{.Image}}' "$bad_container")" = "$candidate_id"
test "$("${docker_cli[@]}" inspect --format '{{.State.Health.Status}}' "$bad_container")" = unhealthy
test "$(http_status "$bad_container" live)" = 200
test "$(http_status "$bad_container" ready)" = 503
printf 'Candidate rejected (%s): live=200 ready=503.\n' "$candidate_id"

rollback_started="$(date +%s%3N)"
compose "$stable" up --detach --no-build --no-deps --force-recreate --wait --wait-timeout 50 api
restored="$(compose "$stable" ps --quiet api)"
test "$("${docker_cli[@]}" inspect --format '{{.Image}}' "$restored")" = "$stable_id"
test "$(http_status "$restored" ready)" = 200
test "$(compose "$stable" ps --quiet db)" = "$db_before"
test "$(compose "$stable" ps --all --quiet initialize)" = "$initializer_before"
test "$(snapshot)" = "$before"
verified_at="$(date +%s%3N)"

printf 'Stable image restored (%s). Business counts, object IDs and PDF digest match.\n' "$stable_id"
printf 'Rollback to verified service: %s ms. Candidate attempt to verified service: %s ms.\n' \
    "$((verified_at - rollback_started))" "$((verified_at - incident_started))"
