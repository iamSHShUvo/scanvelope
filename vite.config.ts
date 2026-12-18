import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Netlify serves from the root by default; BASE_PATH remains available for subpath hosting.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  build: { target: 'es2022' },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Scanvelope',
        short_name: 'Scanvelope',
        description: 'Scan documents to clean PDFs and share them instantly.',
        theme_color: '#1f3fd1',
        background_color: '#eef1f5',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
});
