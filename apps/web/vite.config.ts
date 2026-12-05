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
        target: 'http://localhost:8090',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/identity/, ''),
      },
      '/api/pbac': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/pbac/, ''),
      },
    },
  },
});
