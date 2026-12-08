import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // With the default VITE_API_URL (/api), the dev and preview servers forward API calls to the backend.
  const proxy = { '/api': env.VITE_API_PROXY_TARGET || 'http://localhost:5000' };

  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
  };
});
