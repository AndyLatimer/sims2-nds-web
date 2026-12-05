import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localStorageSyncPlugin } from './vite-plugins/localStorageSync';

export default defineConfig({
  base: './',
  plugins: [react(), localStorageSyncPlugin()],
  server: {
    port: 5173,
    // Escucha en la red local para poder jugar desde el móvil (mismo Wi‑Fi)
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
