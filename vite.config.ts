/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Lokal läuft die App unter http://localhost:5173/. Auf GitHub Pages (https://<name>.github.io/<repo>/)
// setzt der Workflow "Veröffentlichen" den Pfad beim Bauen (npm run build -- --base=/<repo>/).
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Service Worker: Alle App-Dateien werden zwischengespeichert, damit die App auch ohne Internet startet
    // und die zuletzt geladenen Noten zeigt (lib/cache.ts). Eine neue Version gilt ab dem nächsten Start –
    // die App lädt nie mitten in einem Formular neu.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      manifest: false, // public/manifest.webmanifest bleibt, wie es ist
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    env: { TZ: 'Europe/Zurich' },
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
