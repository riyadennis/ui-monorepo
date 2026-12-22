# ui-monorepo

React UI monorepo managed with [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces).

## Structure

```
apps/
  web/            # Vite + React app (the personal site + playgrounds)
    nginx/        # production nginx config template (+ security-headers snippet)
packages/
  ui/             # Shared React component library (@ui-monorepo/ui)
  rego/           # Rego v1 source builder (@ui-monorepo/rego)
  pbac/           # Typed client for the pbac policy API (@ui-monorepo/pbac)
  identity/       # Typed client for identity-server: login/register/me (@ui-monorepo/identity)
tsconfig.base.json  # Shared TypeScript config
```

## Getting started

```bash
npm install        # install all workspace dependencies
npm run dev         # start the web app at http://localhost:5173
```

Most of the site is static. The **pbac playground** (`/playground/pbac`) needs you to sign in,
which needs two backends running locally. The Vite dev server proxies to them, stripping the prefix:

| Browser path       | Proxied to              | Backend repo                          |
| ------------------ | ----------------------- | ------------------------------------- |
| `/api/identity/*`  | `http://localhost:8090` | `github.com/riyadennis/identity-server` |
| `/api/pbac/*`      | `http://localhost:8080` | `github.com/riyadennis/pbac`          |

1. **identity-server on :8090** (REST, MySQL). Give it an RSA key pair (`KEY_PATH` dir with
   `private.pem` / `public.pem`), `ISSUER`, and optionally `ADMIN_EMAIL` / `ADMIN_PASSWORD` to
   bootstrap an admin account. Accounts created through **Register** always get the `user` role
   (list, view and evaluate policies); only `admin` can create, update and delete them.
2. **pbac on :8080** (Postgres), verifying identity's tokens with the public key:
   `JWT_PUBLIC_KEY_PATH=<KEY_PATH>/public.pem JWT_ISSUER=<same ISSUER> JWT_AUDIENCE=pbac`.

   Or run pbac with `AUTH_DISABLED=true` (local dev only) to skip its token checks, e.g.
   before the key pair is set up or when calling pbac directly with curl. Note the UI still
   asks you to sign in (through identity-server) before it opens `/playground/pbac`.

See each backend's README for its full env and how to start it.

### Runtime auth flow

How a request carries identity from the browser through nginx to the two backends — sign-in
against identity-server, then bearer-token calls to pbac:

![Runtime auth flow: browser → nginx proxy → identity-server (login, /user/me) and pbac (JWT-verified /policies)](docs/runtime-auth-flow.png)

> Source: [`docs/runtime-auth-flow.excalidraw`](docs/runtime-auth-flow.excalidraw) (edit this, then re-export the PNG).

## Scripts (run from the repo root)

| Command             | Description                                   |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Start the `web` app dev server                |
| `npm run build`     | Build every workspace                         |
| `npm run typecheck` | Type-check every workspace                    |

## Production image

`apps/web/Dockerfile` (build context: repo root) builds the site and serves it with nginx. The
config is `apps/web/nginx/default.conf.template`, rendered at start-up by the official nginx
image's envsubst entrypoint. Environment:

| Variable                           | Default                | Purpose                                          |
| ---------------------------------- | ---------------------- | ------------------------------------------------ |
| `IDENTITY_UPSTREAM`                | `identity-server:8090` | `host:port` that `/api/identity/*` proxies to    |
| `PBAC_UPSTREAM`                    | `pbac:8080`            | `host:port` that `/api/pbac/*` proxies to        |
| `NGINX_ENTRYPOINT_LOCAL_RESOLVERS` | `1`                    | Lets the entrypoint fill in `resolver` from `/etc/resolv.conf` |

Upstreams are resolved per request, so the container starts even if a backend is missing (that
path returns 502). nginx's resolver ignores DNS search domains, so in Kubernetes use FQDNs, e.g.
`identity-server.riyadennis.svc.cluster.local:8090`.

## Adding a package

Create a folder under `packages/` (library) or `apps/` (application) with its
own `package.json`. Name shared packages `@ui-monorepo/<name>` and depend on
them with `"@ui-monorepo/<name>": "*"`.
