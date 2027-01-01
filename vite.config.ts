import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { sources } from './src/sources.js'

// The page reads the sources itself, and nothing else.
const origins = [...new Set(sources.map((s) => new URL(s.url(new Date())).origin))].join(' ')

// Only in builds: the dev server needs inline scripts.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: `default-src 'self'; connect-src 'self' ${origins}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:`,
    },
  }],
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), csp],
  resolve: { alias: { '@': fileURLToPath(new URL('./app', import.meta.url)) } },
  server: { port: 4173, strictPort: true },
})
