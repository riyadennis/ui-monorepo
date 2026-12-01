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

## Architecture decisions that span multiple files

**Packages are consumed as TypeScript source, not built.** Each package's `main`/`exports` point directly at `src/*.ts`; there is no build step for packages. Vite (and `tsc --noEmit`) resolve the source across the workspace. Consequences a fresh instance must know:
- `tsconfig.base.json` sets `allowImportingTsExtensions: true` and `noEmit: true`, and internal imports in `packages/{rego,pbac}` use **explicit `.ts` extensions** (e.g. `export … from './builder.ts'`). This is deliberate — it lets the packages also run under Node's native type-stripping (`node --experimental-strip-types`), which the `rego` `gen` script relies on. Don't "fix" the `.ts` extensions.
- `packages/rego` avoids TypeScript features Node's strip-only mode can't handle (e.g. constructor parameter-property shorthand).

**The `/api` proxy is the seam to the external pbac backend.** The pbac playground (`apps/web/src/PbacPanel.tsx`) calls `/api/...` via `@ui-monorepo/pbac`'s `PbacClient` (default `baseUrl: '/api'`). That path is handled two ways, and they must stay in sync:
- **Dev:** `apps/web/vite.config.ts` proxies `/api` → `http://localhost:8080`, stripping the `/api` prefix.
- **Prod:** `apps/web/nginx.conf` proxies `/api/` → the in-cluster `pbac` Service with the same prefix-strip.

The backend itself is a **separate Go repo** (`~/go/src/github.com/riyadennis/pbac`) — not in this monorepo. The playground needs it running on `:8080` to function. The API consumes **structured policy definitions** (module/default/rules with field/op/value condition trees) and compiles them to Rego server-side; `@ui-monorepo/pbac/types.ts` mirrors those Go models.

**Blog posts are Markdown loaded at build time.** Post bodies live in `apps/web/src/posts/*.md`; `apps/web/src/blog.ts` loads them via Vite's `import.meta.glob('./posts/*.md', { query: '?raw', eager: true })` and `BlogPost.tsx` renders them with `react-markdown`. Post **metadata** (slug, title, date) lives separately in `apps/web/src/content.ts` — the slug must match the `.md` filename. All site content (bio, experience, projects, posts, socials) is centralized in `content.ts`.

## Deployment

The target is a **single-node k3s cluster on EC2** (a learning exercise), not a PaaS. `deploy/README.md` is the authoritative runbook; `deploy/k8s/` holds the manifests. Key points:
- Images go to **public ECR** under alias `riyadennis` (`public.ecr.aws/riyadennis/ui-monorepo` for web, `.../pbac` for the backend). Public images need no imagePullSecret.
- CI (`.github/workflows/build-push.yml`) builds the web image and pushes to ECR, authenticating to AWS via **GitHub OIDC** (no stored keys). `deploy/aws/setup-github-oidc.sh` provisions the OIDC provider + IAM role once.
- OIDC gotcha seen in practice: this repo's OIDC `sub` claim uses the immutable-ID format (`repo:owner@<id>/repo@<id>:...`), so the IAM trust policy matches on the clean `repository` claim, not `sub`.
- nginx resolves the `pbac` hostname at startup, so `pbac.yaml` must be applied **before** `web.yaml` or the web pod crash-loops.

## Conventions

- Styling is **inline React styles** plus a small `<style>` block in `apps/web/index.html` (the `.prose` classes for Markdown). No CSS framework — match the surrounding inline-style approach.
- Shared packages are named `@ui-monorepo/<name>` and depended on with `"*"`.
- Blog/diagram images live in `apps/web/public/` and are WebP (compressed from source PNGs); reference them as root-absolute paths (`/k8s.webp`).
