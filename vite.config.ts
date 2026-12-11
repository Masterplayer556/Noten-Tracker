/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Die App läuft im Stammverzeichnis der Domain (z. B. https://noten-xyz.vercel.app/).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    env: { TZ: 'Europe/Zurich' },
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
