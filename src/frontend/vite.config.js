import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'

// src/version.json is the one place the release is written; the API reads it too
const versionFile = ['./version.json', '../version.json'].find((f) => existsSync(f))
const appVersion = versionFile ? JSON.parse(readFileSync(versionFile, 'utf8')).version : 'dev'

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  server: {
    port: 3100,
    // Proxy API calls to the backend so there are zero CORS issues in the browser
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      // Proxy /uploads so document images stored as relative paths
      // (/uploads/documents/file.jpg) load correctly in the admin portal
      // regardless of which host the mobile app used during upload.
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      // Socket.IO (polling + websocket upgrade) so the client can connect to the
      // page origin in dev instead of hard-coding localhost:3000.
      '/health': { target: 'http://localhost:3000', changeOrigin: true },
      '/socket.io': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
