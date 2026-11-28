import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Variables que llegan al navegador: las VITE_* propias y las NEXT_PUBLIC_* que crea la
  // integración de Supabase en Vercel (URL y clave publicable, públicas por diseño).
  // Las demás (secretas) nunca se incluyen en el JavaScript de la app.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  // Versión desplegada (commit corto), para cruzar los errores del navegador con los del servidor.
  define: {
    __APP_RELEASE__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev'),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Script externo (no inline) para cumplir la Content-Security-Policy de vercel.json.
      injectRegister: 'script',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Wildly · Organizador de ideas',
        short_name: 'Wildly',
        description: 'Captura, analiza y reparte en tu semana las ideas que se te ocurren.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F4F5F8',
        theme_color: '#121826',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        // Las rutas /api las sirve Vercel: el service worker no debe responder con la app.
        navigateFallbackDenylist: [/^\/api\//],
        // Las fuentes se cachean al usarse (sólo los subconjuntos que el navegador pide).
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
});
