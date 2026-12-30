import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local backend targets for the dev proxy. Each has a documented default (the
// standalone local port) and an env override, so a non-standard setup — e.g. the
// ingestion-service's zarf docker-compose, which bundles identity on :8095 and
// the gql-server on :8093 — needs no edit to this file:
//   IDENTITY_PROXY_TARGET=http://localhost:8095 \
//   INGESTION_PROXY_TARGET=http://localhost:8093 npm run dev
const env = process.env;
const IDENTITY_TARGET = env.IDENTITY_PROXY_TARGET ?? 'http://localhost:8090';
const PBAC_TARGET = env.PBAC_PROXY_TARGET ?? 'http://localhost:8080';
const INGESTION_TARGET = env.INGESTION_PROXY_TARGET ?? 'http://localhost:8093';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Mirrors the nginx proxy in production (apps/web/nginx/default.conf.template):
    // each backend gets its own prefix, which is stripped before forwarding.
    // Only these specific prefixes are proxied (there is deliberately no bare `/api` rule).
    proxy: {
      '/api/identity': {
        target: IDENTITY_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/identity/, ''),
      },
      '/api/pbac': {
        target: PBAC_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/pbac/, ''),
      },
      '/api/ingestion': {
        target: INGESTION_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/ingestion/, ''),
      },
    },
  },
});
