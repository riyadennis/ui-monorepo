# Local end-to-end stack (kind)

Runs the **whole system on this machine** — the web app plus both Go backends and
their databases — on a local [kind](https://kind.sigs.k8s.io/) cluster. This is a
self-contained alternative to the EC2 runbook in `../README.md`; it uses local
images and in-cluster databases instead of ECR + RDS, and no TLS/ingress.

## What runs

```
kubectl port-forward svc/web 8080:80
        │
   web (nginx: SPA + /api proxy)
        ├─ /api/identity/*  →  identity-server (:8090)  →  MySQL
        └─ /api/pbac/*      →  pbac (:8080)             →  Postgres
                                   ▲
            both mount the same jwt-keys Secret: identity-server signs
            with private.pem, pbac verifies with public.pem
```

## Prerequisites

- `docker`, `kind`, `kubectl`
- The backend repos checked out (override paths with env vars if elsewhere):
  - `~/go/src/github.com/riyadennis/identity-server`
  - `~/go/src/github.com/riyadennis/pbac`

## Run

```bash
./deploy/local/up.sh                       # build, load, apply, wait
kubectl -n portfolio-local port-forward svc/web 8080:80
open http://localhost:8080
./deploy/local/down.sh                     # delete the cluster
```

## How it differs from production (and why)

- **Images are built locally and `kind load`ed**, not pulled from ECR. This avoids
  the registry round-trip *and* the arch mismatch — the ECR `ui-monorepo` image is
  `linux/amd64`, but kind nodes on Apple Silicon are arm64, so a pulled image would
  `exec format error`. Local builds match the host arch.
- **In-cluster MySQL + Postgres** (ephemeral `emptyDir`) replace RDS. Data resets on
  pod restart; both backends re-run migrations on startup.
- **No TLS / ingress / cert-manager** — Let's Encrypt can't validate localhost.
  Access is via `port-forward`.
- **A fixed RSA keypair** (from the identity-server repo's `private.pem`/`public.pem`)
  is injected as the `jwt-keys` Secret so identity-server and pbac agree on the
  signing key. In production these come from a real secret store.

## Gotchas baked in

- `web` upstreams are **FQDNs** (`*.portfolio-local.svc.cluster.local`): nginx's
  `resolver` ignores the pod search domains, so short names wouldn't resolve.
- Backends have **initContainers** that wait for their DB's port before starting,
  so first-boot ordering doesn't crash-loop them.
