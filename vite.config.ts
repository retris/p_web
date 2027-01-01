import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Lähin apteekki',
        short_name: 'Apteekki',
        lang: 'fi',
        display: 'standalone',
        background_color: '#f3f7f5',
        theme_color: '#0b4a3a',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // App shell and pharmacy data only. Map tiles are never stored.
        globPatterns: ['**/*.{js,mjs,css,html,json,svg,png}'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  // `npm run dev` also starts the address-search Worker on this port.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: {
    include: ['{src,worker,scripts}/**/*.test.{ts,tsx}'],
  },
})
