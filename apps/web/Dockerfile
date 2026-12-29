# Build the static site from the monorepo root (build context must be repo root).
FROM node:20-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build -w @ui-monorepo/web

# Serve the static build with nginx. /api/identity/*, /api/pbac/* and
# /api/ingestion/* are proxied to the backends; the config is rendered from a
# template at container start
# (official image entrypoint: /etc/nginx/templates/*.template -> conf.d/ via envsubst).
FROM nginx:1.27-alpine
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 makes the entrypoint export NGINX_LOCAL_RESOLVERS
# (from /etc/resolv.conf) for the template's `resolver` line. The upstreams are
# host:port; override them per environment (k8s needs FQDNs, see the template).
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    IDENTITY_UPSTREAM=identity-server:8090 \
    PBAC_UPSTREAM=pbac:8080 \
    INGESTION_UPSTREAM=ingestion-gql-service:8093
COPY apps/web/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY apps/web/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
