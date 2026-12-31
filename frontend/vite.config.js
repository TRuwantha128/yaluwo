import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import i18n from './scripts/i18n-babel.js'

// The API runs on :8080 (backend/). In development Vite forwards /api to it,
// so the login cookie stays on the same address as the website.
const API = process.env.VITE_API_PROXY ?? 'http://localhost:8080'

export default defineConfig({
  // Sentences go through src/i18n on their way to the page (English, Sinhala, Tamil)
  plugins: [react({ jsxImportSource: 'i18n-jsx', babel: (id) => (/\/src\/(?!i18n\/|data\/)/.test(id) ? { plugins: [i18n] } : {}) }), tailwindcss()],
  resolve: { alias: { 'i18n-jsx': new URL('./src/i18n', import.meta.url).pathname, '/src/i18n/runtime.js': new URL('./src/i18n/runtime.js', import.meta.url).pathname } },
  server: {
    port: 5173,
    proxy: { '/api': { target: API, changeOrigin: true, ws: true } },
  },
  preview: {
    port: 4173,
    proxy: { '/api': { target: API, changeOrigin: true, ws: true } },
  },
})
