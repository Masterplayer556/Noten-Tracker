/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Lokal läuft die App unter http://localhost:5173/. Auf GitHub Pages (https://<name>.github.io/<repo>/)
// setzt der Workflow "Veröffentlichen" den Pfad beim Bauen (npm run build -- --base=/<repo>/).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    env: { TZ: 'Europe/Zurich' },
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
