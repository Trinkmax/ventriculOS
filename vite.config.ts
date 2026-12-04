import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const FORM_GREEN = '#0f4a3c'
/** The ground the app paints first (--ground), so the launch screen and the first frame are the same paper. */
const GROUND = '#e9f0ec'

/**
 * The notes that say where each mascot image comes from (written by
 * scripts/make-assets.mjs beside the WebP files) belong to the repository:
 * the published site does not carry them.
 */
function dropProvenanceNotes(): Plugin {
  let outDir = 'dist'
  return {
    name: 'drop-provenance-notes',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    closeBundle() {
      for (const file of readdirSync(outDir, { recursive: true, encoding: 'utf8' })) {
        if (file.endsWith('.webp.json')) rmSync(join(outDir, file))
      }
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    dropProvenanceNotes(),
    VitePWA({
      // The clinician decides when to take a new version: a calculator that
      // silently changes under a half-typed measurement is worse than a stale one.
      registerType: 'prompt',
      injectRegister: false,
      // The precache glob below already takes every icon; adding the manifest's again would list them twice.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'ventriculOS · Acoplamiento ventrículo-arterial',
        short_name: 'ventriculOS',
        description:
          'Acoplamiento ventrículo-arterial al pie de la cama: Ea, Ees, fenotipo y qué mover, en menos de un minuto.',
        lang: 'es-AR',
        dir: 'ltr',
        start_url: '/?source=pwa',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        theme_color: FORM_GREEN,
        background_color: GROUND,
        categories: ['medical', 'health', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          {
            name: 'Nueva medición',
            short_name: 'Medir',
            url: '/?source=shortcut',
            icons: [{ src: '/icons/shortcut-medir.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'Pacientes',
            short_name: 'Pacientes',
            url: '/pacientes?source=shortcut',
            icons: [{ src: '/icons/shortcut-pacientes.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        // Everything the app needs is in the precache: it must open and compute
        // with no network at the bedside. Supabase calls are never cached.
        // The manifest is added by the plugin itself; the link-preview image and
        // a font subset this Spanish interface never draws stay out.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        globIgnores: ['**/archivo-vietnamese-*'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0') },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5199, strictPort: false },
  preview: { port: 4199 },
  build: {
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Libraries that rarely change get their own files, so an app update
        // downloads only the app.
        manualChunks(id: string) {
          if (/node_modules\/(react|react-dom|scheduler|react-router)\//.test(id)) return 'react'
          if (/node_modules\/(dexie|dexie-react-hooks)\//.test(id)) return 'dexie'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
