import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // Keep fonts as files so the strict Content-Security-Policy needs no data: exception.
  build: { assetsInlineLimit: 0, target: 'es2023' },
})
