import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 8080,
    proxy: {
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,
      },
      '/court-portal': { target: 'http://localhost:8000', changeOrigin: true },
      '/precedents': { target: 'http://localhost:8000', changeOrigin: true },
      '/counsel': { target: 'http://localhost:8000', changeOrigin: true },
      '/evidence': { target: 'http://localhost:8000', changeOrigin: true },
      '/portal': { target: 'http://localhost:8000', changeOrigin: true },
    }
  }
})
