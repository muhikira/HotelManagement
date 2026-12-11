import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/api/reservations': {
        target: 'http://127.0.0.1:8081',
        rewrite: path => path.replace(/^\/api\/reservations/, ''),
      },
      '/api/arrivals': {
        target: 'http://127.0.0.1:8082',
        rewrite: path => path.replace(/^\/api\/arrivals/, ''),
      },
    },
  },
  build: { assetsInlineLimit: 300000 },
});
