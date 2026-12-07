#!/usr/bin/env bash
#
# Bring up the full stack (web + identity-server + pbac + MySQL + Postgres) on a
# local kind cluster, end to end on this machine. Images are built locally for the
# host arch and loaded into kind (no registry, no amd64/arm64 mismatch).
#
# Prereqs: docker, kind, kubectl, and the identity-server + pbac repos checked out.
set -euo pipefail

CLUSTER="portfolio"
NS="portfolio-local"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
IDENTITY_REPO="${IDENTITY_REPO:-$HOME/go/src/github.com/riyadennis/identity-server}"
PBAC_REPO="${PBAC_REPO:-$HOME/go/src/github.com/riyadennis/pbac}"

for d in "$IDENTITY_REPO" "$PBAC_REPO"; do
  [ -d "$d" ] || { echo "ERROR: repo not found: $d (override with IDENTITY_REPO / PBAC_REPO)"; exit 1; }
done

echo "==> 1/6  kind cluster"
kind get clusters 2>/dev/null | grep -qx "$CLUSTER" \
  || kind create cluster --name "$CLUSTER" --config "$ROOT/deploy/local/kind-cluster.yaml"
kubectl config use-context "kind-$CLUSTER"

echo "==> 2/6  build images (host arch)"
# identity-server is pulled from ECR Public (multi-arch, Postgres build) by the
# node at deploy time — only web and pbac are built locally.
docker build -t local/web:dev  -f "$ROOT/apps/web/Dockerfile" "$ROOT"
docker build -t local/pbac:dev "$PBAC_REPO"

echo "==> 3/6  load images into kind"
kind load docker-image local/web:dev local/pbac:dev --name "$CLUSTER"

echo "==> 4/6  namespace + shared JWT keypair secret"
kubectl apply -f "$ROOT/deploy/local/namespace.yaml"
# identity-server signs with private.pem; pbac verifies with public.pem — same pair.
kubectl -n "$NS" create secret generic jwt-keys \
  --from-file=private.pem="$IDENTITY_REPO/private.pem" \
  --from-file=public.pem="$IDENTITY_REPO/public.pem" \
  --dry-run=client -o yaml | kubectl apply -f -

echo "==> 5/6  database (one Postgres: 'pbac' + 'identity-server' databases)"
kubectl apply -f "$ROOT/deploy/local/postgres.yaml"
kubectl -n "$NS" rollout status deploy/postgres --timeout=180s

echo "==> 6/6  backends, then web"
kubectl apply -f "$ROOT/deploy/local/identity-server.yaml" -f "$ROOT/deploy/local/pbac.yaml"
kubectl -n "$NS" rollout status deploy/identity-server --timeout=180s
kubectl -n "$NS" rollout status deploy/pbac --timeout=180s
kubectl apply -f "$ROOT/deploy/local/web.yaml"
kubectl -n "$NS" rollout status deploy/web --timeout=120s

cat <<EOF

Stack is up in namespace '$NS'. Open it with a port-forward:

  kubectl -n $NS port-forward svc/web 18080:80

then browse http://localhost:18080  (API at /api/identity/* and /api/pbac/*).
(Port 18080 avoids the common 8080 clash with Docker Desktop / local servers.)
Tear down with: deploy/local/down.sh
EOF
