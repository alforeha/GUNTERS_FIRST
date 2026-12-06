import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Two pages: /resume/ (the portfolio) and /cad/ (the application).
// The site root has no page; netlify.toml redirects it.
// Test config lives in vitest.config.ts.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        resume: page('resume/index.html'),
        cad: page('cad/index.html'),
      },
    },
  },
  worker: {
    format: 'es',
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
    open: '/resume/',
  },
});
