#!/usr/bin/env bash
set -euo pipefail
cluster=${1:?Usage: bash infra/release/rehearse-kind-rollback.sh KIND_CLUSTER}
test "$(kubectl config current-context)" = "kind-$cluster"
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
chart="$root/infra/helm/operations-hub"
release=(helm -n boh)
test "$("${release[@]}" status boh -o json | python3 -c 'import json,sys; print(json.load(sys.stdin)["info"]["status"])')" = deployed
stable_revision=$("${release[@]}" status boh -o json | python3 -c 'import json,sys; print(json.load(sys.stdin)["version"])')
stable_image=$(kubectl -n boh get deployment boh-api -o jsonpath='{.spec.template.spec.containers[0].image}')
db_uid=$(kubectl -n boh get pod boh-db-0 -o jsonpath='{.metadata.uid}')
baseline=$("${release[@]}" test boh --logs --timeout 2m)
before=$(sed -n '/Web proxy ready/p' <<< "$baseline")
test -n "$before"
printf 'Baseline: %s\n' "$before"
work=$(mktemp -d)
candidate="boh-api:kind-unready-$(date +%s)"
src="$root/infra/release/rehearse-rollback.sh"
awk "/^cat > .*rollout_failure.py.*<<'PY'/ {copying=1; next} copying && /^PY\r?$/ {exit} copying {sub(/\r$/, \"\"); print}" "$src" > "$work/rollout_failure.py"
test -s "$work/rollout_failure.py"
printf 'FROM %s\nCOPY rollout_failure.py /app/rollout_failure.py\nCMD ["uvicorn", "rollout_failure:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]\n' "$stable_image" > "$work/Dockerfile"
docker build --tag "$candidate" "$work" >/dev/null
kind load docker-image --name "$cluster" "$candidate"
restore_needed=1
trap 'if [[ "$restore_needed" == 1 ]]; then "${release[@]}" rollback boh "$stable_revision" --wait --timeout 150s >&2; fi' EXIT
started=$(date +%s%3N)
if "${release[@]}" upgrade boh "$chart" --reuse-values --set-string api.image="$candidate" --wait --timeout 65s; then
    echo 'Unexpectedly accepted the unready candidate' >&2
    exit 1
fi
test "$(kubectl -n boh get deployment boh-api -o jsonpath='{.spec.template.spec.containers[0].image}')" = "$candidate"
kubectl -n boh exec -i deploy/boh-api -c api -- python - <<'PY'
from urllib.error import HTTPError
from urllib.request import urlopen
origin = "http://127.0.0.1:8000"
with urlopen(origin + "/api/live", timeout=5) as response:
    assert response.status == 200
try:
    urlopen(origin + "/api/ready", timeout=5)
except HTTPError as error:
    assert error.code == 503
else:
    raise SystemExit("Expected readiness to return 503")
print("Candidate live=200 ready=503")
PY
detected=$(date +%s%3N)
"${release[@]}" rollback boh "$stable_revision" --wait --timeout 150s
restore_needed=0
test "$(kubectl -n boh get deployment boh-api -o jsonpath='{.spec.template.spec.containers[0].image}')" = "$stable_image"
test "$(kubectl -n boh get pod boh-db-0 -o jsonpath='{.metadata.uid}')" = "$db_uid"
"${release[@]}" test boh --logs --timeout 2m | tee "$work/smoke.txt"
test "$(sed -n '/Web proxy ready/p' "$work/smoke.txt")" = "$before"
verified=$(date +%s%3N)
printf 'Detection and checks: %s ms. Rollback and smoke check: %s ms.\n' "$((detected-started))" "$((verified-detected))" | tee "$work/timing.txt"
printf 'EVIDENCE=%s\n' "$work"
