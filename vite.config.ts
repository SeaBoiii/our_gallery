import { rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Generated preview photos are for local mock mode only; never deploy them. */
function dropDevelopmentSamples(): Plugin {
  let outDir = 'dist'
  return {
    name: 'drop-development-samples',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    async closeBundle() { await rm(resolve(outDir, 'samples'), { recursive: true, force: true }) },
  }
}

/**
 * Dev server only: lets the /dev/og page save the social card it draws into public/.
 * Only a fixed list of file names can be written, and nothing of this exists in a build.
 */
function saveDevAssets(): Plugin {
  const allowed = new Set(['og.jpg'])
  return {
    name: 'save-dev-assets',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev/save-asset', (request, response) => {
        const name = new URL(request.url ?? '', 'http://localhost').searchParams.get('name') ?? ''
        if (request.method !== 'POST' || !allowed.has(name)) { response.statusCode = 400; response.end('Not allowed'); return }
        const chunks: Buffer[] = []
        request.on('data', (chunk: Buffer) => chunks.push(chunk))
        request.on('end', () => {
          void writeFile(resolve(server.config.root, 'public', name), Buffer.concat(chunks))
            .then(() => { response.statusCode = 204; response.end() })
            .catch(() => { response.statusCode = 500; response.end('Write failed') })
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), dropDevelopmentSamples(), saveDevAssets()],
  build: {
    // HEIC support is intentionally isolated in an on-demand chunk; it never
    // enters the initial gallery bundle.
    chunkSizeWarningLimit: 1400,
  },
})
