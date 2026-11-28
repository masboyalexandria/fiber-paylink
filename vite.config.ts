import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Fiber WASM (fiber-js) requires a cross-origin isolated page
// (SharedArrayBuffer). These headers enable it on dev + preview servers.
// The production host must send the same two headers.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: isolationHeaders,
  },
  preview: {
    headers: isolationHeaders,
  },
  // fiber-js ships a large WASM worker; keep Vite from inlining it.
  worker: {
    format: 'es',
  },
})
