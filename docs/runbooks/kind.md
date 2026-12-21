# Operations Hub on kind

Use an isolated kind cluster, Docker, kubectl and Helm 3. The chart keeps
PostgreSQL and uploaded PDFs on separate claims. It runs one API replica and
uses the `Recreate` strategy so two processes do not migrate or write to the
same local upload volume during replacement.

These Bash commands use the release name `boh`. The frontend binds its API
proxy target at build time. Keep that target consistent with the release's API
Service name if you choose a different name.

```bash
set -euo pipefail
export KUBECONFIG="$(mktemp)"
kind create cluster --name boh-lab --kubeconfig "$KUBECONFIG" --wait 120s
docker build --tag boh-api:kind-local backend
docker build --tag boh-web:kind-local --build-arg API_URL=http://boh-api:8000 frontend
kind load docker-image --name boh-lab boh-api:kind-local boh-web:kind-local
kubectl create namespace boh

umask 077
secret_file="$(mktemp)"
db_password="$(openssl rand -hex 24)"
demo_password="$(openssl rand -hex 16)"
{
  printf 'postgres-password=%s\n' "$db_password"
  printf 'database-url=postgresql+psycopg://boh:%s@boh-db:5432/boh\n' "$db_password"
  printf 'jwt-secret=%s\n' "$(openssl rand -hex 32)"
  printf 'demo-password=%s\n' "$demo_password"
} > "$secret_file"
kubectl -n boh create secret generic boh-lab-secrets --from-env-file="$secret_file"
rm -f -- "$secret_file"
helm lint infra/helm/operations-hub
helm upgrade --install boh infra/helm/operations-hub --namespace boh \
  --set demo.enabled=true --wait --timeout 5m
helm test boh --namespace boh --logs --timeout 2m
```

The test calls the frontend, then logs in through its proxy, reads the seeded
requests and downloads a PDF. To verify persistence, restart the API pod with
`kubectl -n boh rollout restart deployment/boh-api`, wait with
`kubectl -n boh rollout status deployment/boh-api --timeout=120s`, and repeat
`helm test boh --namespace boh --logs`. Compare the displayed counts and digest.

For browser access, run `kubectl -n boh port-forward svc/boh-web 3001:3000`
and open `http://127.0.0.1:3001/login`. The demo login is
`admin@example.com` and uses the `demo_password` variable from setup. Delete the
disposable cluster and its data when the lab is finished with
`kind delete cluster --name boh-lab`.

The lab uses mock AI, synthetic data and a single node. A production rollout
requires shared upload storage, migration compatibility checks and a
production identity and secret management design.
