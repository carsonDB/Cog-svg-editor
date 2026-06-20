import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  worker: {
    format: 'es',
  },
  server: {
    host: 'localhost',
    port: 4174,
  },
  preview: {
    host: 'localhost',
    port: 4174,
  },
})
