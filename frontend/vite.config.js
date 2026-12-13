import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// In dev mode (npm run dev) API and images are proxied to the Node server on port 3001.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001', '/images': 'http://localhost:3001' } }
});
