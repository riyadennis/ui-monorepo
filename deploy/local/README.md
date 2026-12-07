# Local end-to-end stack (kind)

Runs the **whole system on this machine** — the web app plus both Go backends and
their databases — on a local [kind](https://kind.sigs.k8s.io/) cluster. This is a
self-contained alternative to the EC2 runbook in `../README.md`; it uses local
images and in-cluster databases instead of ECR + RDS, and no TLS/ingress.

## What runs

```
kubectl port-forward svc/web 18080:80
        │
   web (nginx: SPA + /api proxy)
        ├─ /api/identity/*  →  identity-server (:8090)  ┐
        └─ /api/pbac/*      →  pbac (:8080)             │
                                   ▲                    │
            both mount the same jwt-keys Secret:        ▼
            identity-server signs with private.pem,   one Postgres
            pbac verifies with public.pem             ├─ db "pbac"
                                                      └─ db "identity-server"
```

## Prerequisites

- `docker`, `kind`, `kubectl`
- The backend repos checked out (override paths with env vars if elsewhere):
  - `~/go/src/github.com/riyadennis/identity-server`
  - `~/go/src/github.com/riyadennis/pbac`

## Run

```bash
./deploy/local/up.sh                       # build, load, apply, wait
kubectl -n portfolio-local port-forward svc/web 18080:80   # 8080 often clashes with Docker Desktop
open http://localhost:18080
./deploy/local/down.sh                     # delete the cluster
```

## How it differs from production (and why)

- **web and pbac are built locally and `kind load`ed** (host arch); **identity-server
  is pulled from ECR** (multi-arch, pinned to a version tag). Building web/pbac locally
  sidesteps an arch trap — the ECR `ui-monorepo` image is `linux/amd64`, but kind nodes
  on Apple Silicon are arm64, so a pulled amd64 image would `exec format error`. The
  identity-server ECR image is multi-arch, so its arm64 variant pulls cleanly.
- **One in-cluster Postgres with two databases** (`pbac` + `identity-server`, via an
  initdb ConfigMap), replacing RDS. Ephemeral (`emptyDir`): data resets on pod restart
  and both backends re-run migrations on startup.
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
