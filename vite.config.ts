import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localStorageSyncPlugin } from './vite-plugins/localStorageSync';

export default defineConfig({
  base: './',
  define: {
    __APP_BUILD_ID__: JSON.stringify(Date.now().toString(36)),
  },
  plugins: [react(), localStorageSyncPlugin()],
  server: {
    port: 5173,
    // Escucha en la red local para poder jugar desde el móvil (mismo Wi‑Fi)
    host: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  preview: {
    port: 4173,
    host: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
