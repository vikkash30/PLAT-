import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The dev server proxies API + Socket.IO traffic to the Express backend so each
// portal's browser only ever talks to one origin. All three portals (customer,
// kitchen, cashier) proxy to the same backend on :5000.
const BACKEND = process.env.VITE_BACKEND_URL ?? 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    host: true,
    port: 3000,
    strictPort: false,
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/uploads': { target: BACKEND, changeOrigin: true },
      '/socket.io': { target: BACKEND, ws: true, changeOrigin: true },
    },
  },
});
