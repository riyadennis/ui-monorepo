import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Mirrors the nginx proxy in production (apps/web/nginx/default.conf.template):
    // each backend gets its own prefix, which is stripped before forwarding.
    // Only these specific prefixes are proxied (there is deliberately no bare `/api` rule).
    proxy: {
      '/api/identity': {
        // Local zarf stack (ingestion-service's docker-compose) publishes the
        // bundled identity-server REST on :8095. Standalone identity-server is :8090.
        target: 'http://localhost:8095',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/identity/, ''),
      },
      '/api/pbac': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/pbac/, ''),
      },
      '/api/ingestion': {
        // Local zarf stack publishes the gql-server on :8093 (go-run path is :9092).
        target: 'http://localhost:8093',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/ingestion/, ''),
      },
    },
  },
});
