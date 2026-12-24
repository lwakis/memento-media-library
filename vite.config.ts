import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** the SW ships from public/ untouched, so stamp its cache names after Vite copies it */
function stampServiceWorker(buildId: string, base: string) {
  return {
    name: 'stamp-service-worker',
    apply: 'build' as const,
    closeBundle() {
      const file = resolve(process.cwd(), 'dist/sw.js')
      try {
        const prefix = base.endsWith('/') ? base : `${base}/`
        const assets = readdirSync(resolve(process.cwd(), 'dist/assets'))
          .filter((name) => /\.(js|css)$/.test(name))
          .map((name) => `${prefix}assets/${name}`)
        /* self-hosted fonts are part of the offline shell too */
        let fonts: string[] = []
        try {
          fonts = readdirSync(resolve(process.cwd(), 'dist/fonts'))
            .filter((name) => /\.woff2$/.test(name))
            .map((name) => `${prefix}fonts/${name}`)
        } catch { /* no self-hosted fonts in this build */ }
        assets.push(...fonts)
        const source = readFileSync(file, 'utf8')
          .replaceAll('__BUILD_ID__', buildId)
          .replaceAll('__ASSETS__', JSON.stringify(assets))
        writeFileSync(file, source)
      } catch {
        /* a build without a public/ folder is still a valid build */
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const ci = process.env.CI === 'true'
  const buildId = `${env.VITE_APP_VERSION || '1.1.0'}-${(env.VITE_BUILD_DATE || new Date().toISOString()).replace(/[^a-zA-Z0-9.-]/g, '-')}`
  const base = (env.VITE_BASE || '/').replace(/\/?$/, '/')
  return {
    plugins: [react(), stampServiceWorker(buildId, base)],
    base,
    define: {
      __APP_VERSION__: JSON.stringify(env.VITE_APP_VERSION || '1.1.0'),
      __BUILD_DATE__: JSON.stringify(env.VITE_BUILD_DATE || new Date().toISOString()),
    },
    build: {
      /* three.js and its helpers are stable across app releases — give them their own
         long-lived chunks so the shell and the room can be cached independently */
      /* three.js is a single 745 kB vendor module; the gzip budget is enforced by
         scripts/bundle-budget.mjs (197 kB). See docs/adr/0008-room-chunk-budget.md. */
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          manualChunks(id) {
            /* Vite's preload helper is shared by the entry and the lazy chunks; pin it to the
               react chunk so the entry never imports the three chunk just for that helper
               (which made index.html preload 745 kB of three.js on every screen) */
            if (id.includes('preload-helper')) return 'react'
            if (!id.includes('node_modules')) return undefined
            if (/postprocessing|@react-three\/postprocessing/.test(id)) return 'postprocessing'
            if (/three|@react-three/.test(id)) return 'three'
            if (/react|scheduler/.test(id)) return 'react'
            return undefined
          },
        },
      },
    },
    test: {
      globals: true,
      testTimeout: 30000,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
      sequence: { shuffle: ci },
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html', 'json-summary'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/main.tsx', 'src/types.ts', 'src/test/**', 'src/**/__tests__/**', 'src/**/*.test.*'],
        thresholds: {
          statements: 95,
          branches: 90,
          functions: 90,
          lines: 95,
          'src/lib/**': { statements: 95, branches: 80, functions: 100, lines: 95 },
          'src/components/**': { statements: 95, branches: 85, functions: 100, lines: 95 },
          'src/data/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        },
      },
    },
  }
})
