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

With the demo installed on the isolated cluster, run the rollback rehearsal
from the repository root using Bash, GNU coreutils and Python 3. On Windows,
use WSL with the same Docker engine and kind kubeconfig used for setup:

```bash
bash infra/release/rehearse-kind-rollback.sh boh-lab
```

The script loads a deliberately unready API image and waits for Helm to reject
the upgrade. The API is temporarily unavailable during this exercise. After
restoring the previous Helm revision, the script checks the API image,
PostgreSQL pod UID, request and document counts, and PDF digest. It prints
the directory containing the smoke test output and timings.

For browser access, run `kubectl -n boh port-forward svc/boh-web 3001:3000`
and open `http://127.0.0.1:3001/login`. The demo login is
`admin@example.com` and uses the `demo_password` variable from setup. Delete the
disposable cluster and its data when the lab is finished with
`kind delete cluster --name boh-lab`.

The lab uses mock AI, synthetic data and a single node. A production rollout
requires shared upload storage, migration compatibility checks and a
production identity and secret management design.

## GitOps

Install Argo CD 3.6.7 on the lab cluster using its
[release instructions](https://github.com/argoproj/argo-cd/releases/tag/v3.6.7).
Create the `boh-gitops` namespace and provision a fresh demo secret there
using the same keys and database hostname as in the Helm setup. The kind node
must already have both application images loaded.

The Application pins the Git revision used in the validation. Apply it in
the lab cluster. Argo CD and the Helm exercise use separate namespaces and
each manages its own PostgreSQL and uploads.

```bash
kubectl apply -f infra/gitops/operations-hub-kind.yaml
kubectl -n argocd wait application/operations-hub-kind \
  --for=jsonpath='{.status.sync.status}'=Synced --timeout=5m
kubectl -n argocd wait application/operations-hub-kind \
  --for=jsonpath='{.status.health.status}'=Healthy --timeout=5m
```

In the GitOps environment, revert the candidate image change in Git and wait
for Argo CD to reconcile the resulting commit. Advance `targetRevision` to
that commit when the lab pins individual commits. The Helm rollback script
applies to the Helm-managed release in `boh`.

## Monitoring

Install the stack with Helm and apply the alert and dashboard:

```bash
helm upgrade --install monitoring \
  oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack \
  --version 92.10.0 --namespace monitoring --create-namespace \
  --set nodeExporter.enabled=false --wait --timeout 10m
kubectl apply -f infra/monitoring/
kubectl -n monitoring port-forward svc/monitoring-grafana 3002:80
```

Open `http://127.0.0.1:3002` and log in with the credentials from the
`monitoring-grafana` Secret in namespace `monitoring`. Search for
**Operations Hub on kind**.
The dashboard shows available and desired replicas for both namespaces.
Prometheus evaluates the API availability rule using kube-state-metrics.
After a sustained readiness failure, check for
`OperationsHubAPIUnavailable` in Prometheus and verify that it clears after
the release is restored. The lab includes Alertmanager for local inspection.
Use `kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090`
and query:

```promql
ALERTS{alertname="OperationsHubAPIUnavailable", alertstate="firing"}
```
