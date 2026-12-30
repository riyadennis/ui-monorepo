# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A personal website / portfolio for Riya Dennis, built as an **npm-workspaces monorepo**. The site (`apps/web`) doubles as a showcase for its own shared packages: two interactive tools (a Rego generator and a live pbac policy API playground) are rendered as project demos.

## Commands

Run from the repo root (npm workspaces):

| Command | What it does |
| --- | --- |
| `npm install` | Install all workspace deps (sets up the symlinks between packages) |
| `npm run dev` | Start the web app (Vite) at http://localhost:5173 |
| `npm run build` | Build every workspace (`--if-present`) |
| `npm run typecheck` | Type-check every workspace |
| `npm run gen -w @ui-monorepo/rego` | Run the Rego generator script → writes `.rego` files to `packages/rego/generated/` |

There is **no test runner and no linter** wired up yet — `npm run lint` is a no-op (`--if-present`). The real correctness gate is `npm run typecheck` (each package's `typecheck` is `tsc --noEmit`). The web `build` also runs `tsc --noEmit` before `vite build`.

## Workspace layout

- `apps/web` — `@ui-monorepo/web`, the Vite + React 18 + react-router SPA. The only runnable app.
- `packages/ui` — `@ui-monorepo/ui`, shared React components (the design system; currently `Button`).
- `packages/rego` — `@ui-monorepo/rego`, a dependency-free builder that emits Rego v1 policy **source strings**.
- `packages/pbac` — `@ui-monorepo/pbac`, a typed REST client + TypeScript mirror of the external pbac API's models.
- `packages/identity` — `@ui-monorepo/identity`, a typed REST client for the external identity-server (login, register, `/user/me`).
- `packages/ingestion` — `@ui-monorepo/ingestion`, a typed client for the external ingestion-service's GraphQL `singleUpload` mutation (file upload).

## Architecture decisions that span multiple files

**Packages are consumed as TypeScript source, not built.** Each package's `main`/`exports` point directly at `src/*.ts`; there is no build step for packages. Vite (and `tsc --noEmit`) resolve the source across the workspace. Consequences a fresh instance must know:
- `tsconfig.base.json` sets `allowImportingTsExtensions: true` and `noEmit: true`, and internal imports in `packages/{rego,pbac,identity}` use **explicit `.ts` extensions** (e.g. `export … from './builder.ts'`). This is deliberate — it lets the packages also run under Node's native type-stripping (`node --experimental-strip-types`), which the `rego` `gen` script relies on. Don't "fix" the `.ts` extensions.
- `packages/rego` and `packages/identity` avoid TypeScript features Node's strip-only mode can't handle (e.g. constructor parameter-property shorthand).

**Three `/api/*` prefixes are the seam to the external backends.** The browser only ever talks to its own origin; each backend has its own prefix, which the proxy strips:

| Prefix | Backend (separate Go repo) | Local port | Client package (default `baseUrl`) |
| --- | --- | --- | --- |
| `/api/identity` | identity-server (`~/go/src/github.com/riyadennis/identity-server`) | `:8090` | `@ui-monorepo/identity` (`/api/identity`) |
| `/api/pbac` | pbac (`~/go/src/github.com/riyadennis/pbac`) | `:8080` | `@ui-monorepo/pbac` (`/api/pbac`) |
| `/api/ingestion` | ingestion-service, GraphQL transport (`~/go/src/github.com/riyadennis/ingestion-service`) | `:8093` | `@ui-monorepo/ingestion` (`/api/ingestion/graphql`) |

The proxy is defined twice and the two must stay in sync:
- **Dev:** `apps/web/vite.config.ts` proxies `/api/identity` → `http://localhost:8090`, `/api/pbac` → `http://localhost:8080`, and `/api/ingestion` → `http://localhost:8093`, prefix-stripped. Only those three prefixes; there is deliberately no bare `/api` rule. Each target is env-overridable (`IDENTITY_PROXY_TARGET` / `PBAC_PROXY_TARGET` / `INGESTION_PROXY_TARGET`) so a non-standard local layout — e.g. the ingestion-service's zarf `docker-compose`, which bundles identity on `:8095` and the gql-server on `:8093` — needs no file edit.
- **Prod:** `apps/web/nginx/default.conf.template` (rendered by the official nginx image's envsubst entrypoint into `conf.d/default.conf`) does the same with `set $upstream …; rewrite …; proxy_pass http://$upstream;`. Upstreams come from env `IDENTITY_UPSTREAM` / `PBAC_UPSTREAM` / `INGESTION_UPSTREAM` (Dockerfile defaults `identity-server:8090` / `pbac:8080` / `ingestion-gql-service:8093`; k8s sets FQDNs because nginx's `resolver` ignores search domains) and are resolved per request via `resolver ${NGINX_LOCAL_RESOLVERS}` (`NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1`), so a missing backend gives a 502 instead of crash-looping the pod. The `/api/ingestion/` location raises `client_max_body_size` to `100m` (the server default is `1m`) because the ingestion-service accepts uploads up to 100 MB. In the template, envsubst substitutes any **defined** env var written as `${VAR}` or `$VAR`, so nginx's own variables must stay lowercase (`$host`, `$pbac_upstream`, `$ingestion_upstream`). `security-headers.conf` is a plain snippet included wherever a location sets its own `add_header`. The old `apps/web/nginx.conf` is unused (kept only because files can't be deleted from the agent sandbox; safe to delete).

The ingestion GraphQL `singleUpload(file: Upload!): String!` mutation uses the **graphql-multipart-request-spec** (the `Upload` scalar can't be JSON): `@ui-monorepo/ingestion`'s `IngestionClient.singleUpload(file)` posts a `FormData` with `operations` + `map` + the file part, carries the bearer token, and returns the stored object name. Auth is enforced in the service's middleware *before* the resolver, so a bad/missing token is a real HTTP **401**, while a resolver failure (disallowed content type, >100 MB) is HTTP **200** with a GraphQL `errors` array — the client handles both. The upload screen is `apps/web/src/UploadPanel.tsx` at the protected route `/playground/upload`. The GraphQL image is deployed as `public.ecr.aws/m2t8k7b3/ingestion-gql-service`.

**Auth.** identity-server issues an RS256 JWT (`POST /login` with HTTP Basic `email:password`; claims include `email` and `role` = `admin`|`user`); pbac verifies it and requires `Authorization: Bearer <jwt>` on `/policies*` and `/graphql` (admins can do everything, any signed-in user can list/read/evaluate). In the web app:
- `apps/web/src/auth.tsx` — `AuthProvider` (wrapped around `<App>` inside the router in `main.tsx`) and `useAuth()`. Keeps the token in `sessionStorage`, loads the profile via `GET /user/me` on load, and exposes `login`, `register` (then auto-login), `logout`, `isAdmin`, a stable `getToken()` and `handleUnauthorized()` (logout + navigate to `/login?next=<current path>`).
- `apps/web/src/RequireAuth.tsx` wraps protected routes (only `/playground/pbac`); `/login` and `/register` are `pages/Login.tsx` / `pages/Register.tsx`. Everything else (incl. the Rego playground) is public.
- `PbacPanel.tsx` builds its `PbacClient` from the context (`useMemo`, with `getToken` + `onUnauthorized: handleUnauthorized`), so every pbac call carries the bearer token and a 401 sends the user to login. A 401 from identity's `/user/me` just clears the session (`RequireAuth` then redirects if the page is protected). Create/update/delete controls are only rendered for admins; the server enforces this regardless.
- `POST /policies/{id}/evaluate`: if `input` has no `subject` key, pbac injects `input.subject = {id, email, role}` from the token, so rules like `subject.role eq "admin"` test against the signed-in user.

The API consumes **structured policy definitions** (module/default/rules with field/op/value condition trees) and compiles them to Rego server-side; `@ui-monorepo/pbac/types.ts` mirrors those Go models. `@ui-monorepo/identity/types.ts` mirrors identity-server's `store.Token`, the `/user/me` profile and `foundation.Response` (error body `{status, message, "error-code"}`).

**Keep the auth-flow diagram in sync.** The runtime auth flow is illustrated in `README.md` by `docs/runtime-auth-flow.png`, whose editable source is `docs/runtime-auth-flow.excalidraw`. When you change anything in this Auth section's flow — the proxy prefixes/upstreams, the token issue/verify handshake, which routes `RequireAuth` guards, `/user/me` loading, the 401 → `/login?next=` redirect, or the `evaluate` subject injection — regenerate the diagram (edit the `.excalidraw`, re-export the PNG; the `excalidraw-diagram` skill can rebuild it) and update the PNG so the README stays accurate.

**Blog posts are Markdown loaded at build time.** Post bodies live in `apps/web/src/posts/*.md`; `apps/web/src/blog.ts` loads them via Vite's `import.meta.glob('./posts/*.md', { query: '?raw', eager: true })` and `BlogPost.tsx` renders them with `react-markdown`. Post **metadata** (slug, title, date) lives separately in `apps/web/src/content.ts` — the slug must match the `.md` filename. All site content (bio, experience, projects, posts, socials) is centralized in `content.ts`.

## Deployment

There are two deployment paths. `deploy/k8s/` (the EC2/k3s runbook in `deploy/README.md`) is **superseded by the `k8s-engine/platform` repo** and kept for reference only. `deploy/local/` is the live, working one (see below). Key points for the EC2/ECR path:
- Images go to **public ECR** under alias `m2t8k7b3` (`public.ecr.aws/m2t8k7b3/ui-monorepo` for web, `.../pbac` and `.../identity-server` for the backends). Public images need no imagePullSecret. CI reads the alias from the `ECR_PUBLIC_ALIAS` repo variable.
- CI (`.github/workflows/build-push.yml`) builds the web image and pushes to ECR, authenticating to AWS via **GitHub OIDC** (no stored keys). `deploy/aws/setup-github-oidc.sh` provisions the OIDC provider + IAM role once.
- OIDC gotcha seen in practice: this repo's OIDC `sub` claim uses the immutable-ID format (`repo:owner@<id>/repo@<id>:...`), so the IAM trust policy matches on the clean `repository` claim, not `sub`.
- nginx resolves the backend hostnames per request (variables + `resolver`), so `web` starts even if `identity-server` or `pbac` isn't deployed yet; their `/api/*` paths return 502 until they are.

### Local end-to-end (`deploy/local/`)

Runs the **whole stack on a local kind cluster** (namespace `portfolio-local`): `deploy/local/up.sh` creates the cluster, builds `web` + `pbac` locally and `kind load`s them (host arch — avoids the ECR images being amd64-only vs arm64 Mac nodes), pulls **`identity-server` from ECR** (multi-arch, pinned to a version tag like `2.9.0`), then applies the manifests. `down.sh` deletes the cluster. Access via `kubectl -n portfolio-local port-forward svc/web 8080:80`. Specifics worth knowing:
- **One Postgres, two databases**: `pbac` (primary) and `identity-server` (created by an initdb ConfigMap in `postgres.yaml`). identity-server uses Postgres (`POSTGRES_*` env) — it migrated off MySQL; there is no MySQL.
- **Shared RSA keypair**: `up.sh` creates the `jwt-keys` Secret from the identity-server repo's `private.pem`/`public.pem`; identity-server signs with it, pbac verifies with the public half.
- **Issuer/audience must line up**: identity-server's `ISSUER`/`AUDIENCE` env set the token's `iss`/`aud`, which must equal pbac's `JWT_ISSUER`/`JWT_AUDIENCE` (`identity-server` / `pbac`) — pbac rejects a token whose `iss` doesn't match.
- Databases are ephemeral (`emptyDir`); both backends re-run migrations on start.

## Conventions

- Styling is **inline React styles** plus a `<style>` block in `apps/web/index.html`. No CSS framework — match the surrounding inline-style approach. The `<style>` block holds what inline styles can't express: CSS custom properties (the theme), the app-shell layout + its responsive `@media` rules (the icon rail → top-bar), and the `.prose` Markdown classes.
- **Design tokens live in `apps/web/src/theme.ts`** (`colors`, `fontSize`, `radii`, `font`, `measure`) — import these instead of hard-coding hex/sizes. The `colors.*` values are `var(--…)` references, not literals.
- **Theming** is driven by a `data-theme` attribute on `<html>` (`light`/`dark`). Light + dark palettes are defined as CSS variables in `index.html`; because `colors.*` tokens point at those variables, changing `data-theme` re-themes every inline style at once. The theme toggle lives in the nav rail (`Layout.tsx`) and persists to `localStorage` (`ui-monorepo.theme`); a blocking `<head>` script sets the initial theme (saved pref → `prefers-color-scheme`) **before first paint** to avoid a flash — don't move theme init into React. Use `colors.onAccent`/`colors.accentSolid` for text/background on the accent (not `colors.surface`, which inverts in dark mode).
- **Web font:** headings and body use **Newsreader** (serif), loaded from Google Fonts in `index.html` with `preconnect` + `display=swap`. This is a deliberate dependency (the editorial look) that reverses the earlier system-ui-only stance — don't "optimise" it back to system fonts. Dates/numbers use the `font.mono` stack for an editorial accent.
- Nav icons are **dependency-free inline SVGs** in `apps/web/src/icons.tsx` (`stroke="currentColor"` so they follow the theme). No icon library.
- Shared packages are named `@ui-monorepo/<name>` and depended on with `"*"`.
- Blog/diagram images live in `apps/web/public/` and are WebP (compressed from source PNGs); reference them as root-absolute paths (`/k8s.webp`).
