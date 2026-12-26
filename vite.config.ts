import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Two pages: the app (index.html, served at / in Docker and inside Capacitor, at /app on Vercel) and the
// landing site (site/index.html, served at / on Vercel and at /site/ in Docker).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: true, port: 3000 },
  preview: { host: true, port: 3000 },
  build: {
    rollupOptions: {
      input: { app: resolve(import.meta.dirname, 'index.html'), site: resolve(import.meta.dirname, 'site/index.html') },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts', 'tests/**/*.test.ts'] },
})
