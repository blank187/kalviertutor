import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Relative Pfade: funktioniert unabhängig vom Repo-Namen auf GitHub Pages und später in der Handy-App
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Klaviertutor',
        short_name: 'Klaviertutor',
        description: 'Klavier lernen: Noten lesen, Rhythmus und Übungen',
        lang: 'de',
        theme_color: '#1f2937',
        background_color: '#fdfbf7',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
