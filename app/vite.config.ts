import path from 'node:path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  test: {
    environment: 'node',
  },
  base: './',
  resolve: {
    alias: {
      '@yaaw/locales': path.resolve(__dirname, '../locales'),
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'YAAW.de - Amazon Preisbeobachter',
        short_name: 'YAAW.de',
        description:
          'YAAW ist ein Preisbeobachter für Amazon, der dich über positive Preisveränderungen informiert.',
        theme_color: '#FF9F0E',
        background_color: '#4B5257',
        display: 'standalone',
        scope: './',
        start_url: './?utm_source=pwa',
        icons: [
          {
            src: 'icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
        related_applications: [
          {
            platform: 'play',
            id: 'de.javan.yaaw',
          },
        ],
      },
      workbox: {
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/www\.yaaw\.de\/core\/control\/.*/i,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});