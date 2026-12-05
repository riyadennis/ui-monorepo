# Deploy to a single-node k3s cluster on EC2 (learning runbook)

> **The authoritative manifests and deploy runbook for the full system (web +
> identity-server + pbac) now live in
> [`k8s-engine/platform`](https://github.com/riyadennis/k8s-engine/tree/main/platform)**
> (locally `~/go/src/github.com/riyadennis/k8s-engine/platform`).
> This document keeps the **AWS and EC2 provisioning** steps (RDS, EC2, k3s,
> ingress-nginx, cert-manager); for building, secrets, deploying and verifying,
> follow the platform README. The manifests in `deploy/k8s/` are superseded and
> kept for reference only.

A step-by-step guide to hosting this site, identity-server and pbac on a
self-managed Kubernetes cluster (k3s) on one EC2 instance.

This is a **learning exercise**: it's deliberately hand-driven (no Terraform /
Helm charts) so each piece is visible. Everything here is transferable to a real
multi-node cluster or EKS later.

## Architecture

```
Route53 (your domain) ──▶ Elastic IP ──▶ EC2 (k3s, Traefik disabled)
                                           ├─ ingress-nginx + cert-manager (TLS)
                                           ├─ Ingress  → web Service :80
                                           ├─ web              (nginx: static + /api proxy)
                                           │    ├─ /api/identity/* → identity-server :8090 ─▶ MySQL
                                           │    └─ /api/pbac/*     → pbac :8080            ─▶ PostgreSQL
                                           └─ mysql, postgres StatefulSets (default)
                                                 or Amazon RDS (optional, step 1)
```

The browser only ever talks to the `web` pod. nginx inside it serves the static
build and proxies `/api/identity/*` and `/api/pbac/*` to the backends: the
production equivalent of the Vite dev proxy. identity-server issues RS256 JWTs;
pbac verifies them with the public key. Both run their DB migrations on startup.

## Files

| File | Purpose |
| --- | --- |
| `../apps/web/Dockerfile` | Builds the static site, serves it with nginx |
| `../apps/web/nginx/default.conf.template` | Static serving + SPA fallback + `/api/identity` and `/api/pbac` proxies |
| `aws/setup-github-oidc.sh` | One-time IAM role so CI in ui-monorepo, identity-server and pbac can push to ECR Public via OIDC |
| `k8s/*.yaml` | **Superseded** by `k8s-engine/platform` (web + pbac only, no auth); kept for reference |

---

## 0. Prerequisites

- An AWS account, and a domain you control (DNS managed anywhere).
- A container registry. This guide uses **Public ECR** (`public.ecr.aws/m2t8k7b3/...`).
  Public images are pulled anonymously, so the nodes need no pull secret.
- Local tools: `docker` (with buildx), `kubectl`, `ssh`, AWS CLI v2, and the
  `k8s-engine`, `identity-server` and `pbac` repos checked out.

## 1. (Optional) Provision the databases on RDS

By default the platform runs MySQL (identity-server) and PostgreSQL (pbac) as
StatefulSets on the node, which is fine for learning. To use RDS instead, create
them now and see "Switching to RDS" in the platform README for the secrets.

1. RDS → Create database → PostgreSQL 16, Free tier / `db.t4g.micro`, master user
   `pbac`, initial DB `pbac`. And RDS → MySQL 8.0 for identity-server, user
   `identity`, initial DB `identity` (keep `require_secure_transport` off; the
   identity-server driver connects without TLS).
2. Networking: same VPC you'll launch the EC2 box in. **Not** publicly accessible.
3. After creation, note the **endpoints**. Edit their security groups to allow
   inbound TCP **5432** / **3306 from the EC2 instance's security group** (step 2).

pbac's connection string for RDS (note `sslmode=require`):

```
postgres://pbac:<password>@<rds-endpoint>:5432/pbac?sslmode=require
```

## 2. Launch the EC2 instance

1. Ubuntu 22.04, **t3.medium** (4 GB) recommended with in-cluster databases;
   **t3.small** (2 GB) is enough if the databases are on RDS.
2. Security group inbound: **22** (your IP), **80**, **443** (0.0.0.0/0).
3. Allocate an **Elastic IP** and associate it (so the IP survives reboots).
4. If you use RDS, confirm the instance's SG is allowed inbound on the RDS SGs (step 1.3).

## 3. Install k3s (Traefik disabled, we use ingress-nginx)

SSH in, then:

```bash
curl -sfL https://get.k3s.io | sh -s - --disable traefik --write-kubeconfig-mode 644
# sanity check
sudo k3s kubectl get nodes
```

Copy `/etc/rancher/k3s/k3s.yaml` to your laptop (replace the server IP with the
Elastic IP) to use `kubectl` locally, or just run `kubectl` on the box. k3s ships
a `local-path` default StorageClass (used by the database PVCs) and enforces
NetworkPolicies, which the platform manifests rely on.

## 4. Install ingress-nginx + cert-manager

```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/cloud/deploy.yaml
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/latest/download/cert-manager.yaml
kubectl -n cert-manager rollout status deploy/cert-manager-webhook
```

> On a single node, ingress-nginx's Service is `LoadBalancer`; k3s's ServiceLB
> (klipper) will bind it to the node's ports 80/443, which your SG already allows.
> For the per-IP rate limit on login/register to see real client IPs, also run:
> `kubectl -n ingress-nginx patch svc ingress-nginx-controller -p '{"spec":{"externalTrafficPolicy":"Local"}}'`

## 5. DNS

Point an **A record** for your domain at the **Elastic IP**. cert-manager can only
issue the certificate (HTTP-01 challenge) once the name resolves to the box.

## 6. Build, deploy and verify: k8s-engine/platform

From here on, follow the
[platform runbook](https://github.com/riyadennis/k8s-engine/tree/main/platform#first-time-runbook).
In short:

```bash
# once, from ui-monorepo: CI role trusted by all three repos
./deploy/aws/setup-github-oidc.sh

# from k8s-engine
./platform/scripts/ecr-create-repos.sh                 # once: ui-monorepo, identity-server, pbac
./platform/scripts/build-push.sh                       # or let CI push on main
kubectl config use-context <k3s-context>
DOMAIN=<your-domain> ACME_EMAIL=<you@example.com> ADMIN_EMAIL=<you@example.com> \
  ./platform/scripts/deploy.sh aws                     # secrets, ClusterIssuer, manifests, rollout
./platform/scripts/smoke-test.sh https://<your-domain>
```

If you previously deployed with the old `deploy/k8s/` manifests, delete the old
`web` and `pbac` Deployments first (their selectors differ and are immutable):
`kubectl -n riyadennis delete deployment web pbac`.

---

## Security (do this before going public)

- **pbac is behind JWT auth.** Every `/api/pbac/policies*` and `/api/pbac/graphql`
  call needs `Authorization: Bearer <jwt>` issued by identity-server (RS256; pbac
  holds only the public key). An embedded Rego meta-policy decides what each user
  may do: `admin` can create, update and delete policies; any signed-in user can
  list, read and evaluate. Unauthenticated → 401, not allowed → 403.
- **Self-registration is open** and always creates role `user`. The only admin is
  the one bootstrapped from the `identity-admin` Secret; keep its password safe.
  If a token or key may have leaked, rotate the JWT keys
  (`gen-secrets.sh --force --only jwt-keys`, then restart identity-server and pbac).
- **Rate limiting**: the aws overlay limits `/api/identity/login` and
  `/api/identity/register` per client IP at the ingress (see the
  `externalTrafficPolicy: Local` note in step 4).
- **Network**: only `web` is reachable from the ingress controller; NetworkPolicies
  restrict identity-server and pbac to traffic from web, and each database to its
  own service.
- **Secrets** (JWT keys, DB and admin credentials) are generated at deploy time by
  `k8s-engine/platform/scripts/gen-secrets.sh` and never committed.
- Still worth doing for a real deployment: back up the database volumes (or use
  RDS with automated backups), restrict SSH (22) to your IP or use SSM, and keep
  k3s and the node patched.

## Cost & teardown

Rough monthly cost: `t3.medium` (~$30) or `t3.small` (~$15) + EBS + Elastic IP,
plus `db.t4g.micro` instances if you use RDS. To remove the workloads:
`./platform/scripts/teardown.sh aws [--purge]` from k8s-engine. To stop charges:
delete any RDS instances (snapshot first if you want), terminate the EC2
instance, and release the Elastic IP (idle EIPs are billed).

## Where this goes next

- **GitOps**: install Argo CD and point it at `k8s-engine/platform/overlays/aws` so
  pushes to `main` reconcile the cluster.
- **CI**: each repo's `.github/workflows/build-push.yml` builds and pushes its image
  to ECR Public on push to `main` (`latest`, `sha-<short>`, git tags). They
  authenticate via GitHub OIDC; run `deploy/aws/setup-github-oidc.sh` once to
  create the IAM role they assume (it trusts all three repos).
- **Multi-node / EKS**: the manifests are portable; only the cluster install and
  the ingress LoadBalancer provisioning change.
