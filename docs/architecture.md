# Architecture & Process Flows

This document maps the main flows through the `ui-monorepo` repo: how a request
moves at runtime, how auth and policy evaluation work, and how the code is built
and deployed. Diagrams are [Mermaid](https://mermaid.js.org/) and render on GitHub.

For the authoritative, prose version of these conventions see
[`CLAUDE.md`](../CLAUDE.md); this file is the visual companion.

## 1. Runtime request & auth flow

The browser only ever talks to its own origin. A reverse proxy (Vite in dev,
nginx in prod) strips one of two `/api/*` prefixes and routes to the matching Go
backend. `identity-server` signs JWTs with an RSA private key; `pbac` verifies
them with only the public half.

```mermaid
flowchart TD
    subgraph Browser["Browser — React 18 SPA (apps/web)"]
        UI["Pages / Panels<br/>RegoPanel · PbacPanel"]
        Auth["AuthProvider (auth.tsx)<br/>token in sessionStorage<br/>getToken() · handleUnauthorized()"]
        UI <--> Auth
    end

    subgraph Proxy["Reverse proxy (same origin)<br/>Vite dev · nginx prod — strips prefix"]
        P1["/api/identity → :8090"]
        P2["/api/pbac → :8080"]
    end

    subgraph Backends["External Go backends (separate repos)"]
        ID["identity-server :8090<br/>POST /login, /register<br/>GET /user/me<br/>issues RS256 JWT"]
        PB["pbac :8080<br/>/policies*, /graphql<br/>verifies JWT, compiles<br/>defs → Rego"]
    end

    DB[("Postgres<br/>2 DBs: identity + pbac")]
    Keys{{"Shared RSA keypair<br/>private → sign · public → verify"}}

    Auth -->|"Basic email:password"| P1
    Auth -->|"Bearer JWT"| P2
    P1 --> ID
    P2 --> PB
    ID -->|"signs with"| Keys
    PB -->|"verifies with"| Keys
    ID --- DB
    PB --- DB
    PB -.->|"401"| Auth
    Auth -.->|"redirect /login?next=…"| UI
```

## 2. Auth → policy evaluation sequence

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web SPA (AuthProvider)
    participant I as identity-server
    participant P as pbac

    U->>W: enter credentials (Login.tsx)
    W->>I: POST /login (Basic email:password)
    I-->>W: RS256 JWT (claims: email, role)
    W->>W: store token in sessionStorage
    W->>I: GET /user/me (Bearer JWT)
    I-->>W: profile (loads on app start)

    Note over W,P: PbacPanel builds PbacClient with getToken + onUnauthorized

    U->>W: evaluate policy (/playground/pbac)
    W->>P: POST /policies/{id}/evaluate (Bearer JWT)
    P->>P: verify JWT (public key, iss=identity-server, aud=pbac)
    P->>P: if no input.subject → inject {id,email,role} from token
    P-->>W: decision
    Note right of P: 401 → handleUnauthorized() → /login?next=…
```

## 3. Build & deployment model

Packages are consumed as TypeScript **source** — their `exports` point straight
at `src/*.ts`, so there is no per-package build step. The web app bundles them
via Vite; the Rego builder also runs under Node's native type-stripping for the
`gen` script.

```mermaid
flowchart LR
    subgraph Mono["npm-workspaces monorepo"]
        R["packages/rego"]
        PB["packages/pbac"]
        ID["packages/identity"]
        UI["packages/ui"]
        W["apps/web<br/>Vite + React"]
        R & PB & ID & UI -.->|"consumed as .ts source<br/>(no build step)"| W
    end

    W -->|"npm run build<br/>tsc --noEmit → vite build"| IMG["web Docker image<br/>(nginx + static)"]

    subgraph CI["GitHub Actions (OIDC, no keys)"]
        IMG --> ECR["public ECR<br/>alias m2t8k7b3"]
    end

    ECR --> K8S["k8s / kind<br/>deploy/local = live path<br/>deploy/k8s = reference only"]

    R -->|"npm run gen"| GEN["packages/rego/generated/*.rego"]
```
