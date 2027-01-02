import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import offlineSW from './plastic-hell/offline-sw.js'
import boucleOffline from './boucle/offline.js'

export default defineConfig({
  plugins: [react(), offlineSW(), boucleOffline()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        plastic: resolve(__dirname, 'plastic-hell/index.html'),
        boucle: resolve(__dirname, 'boucle/index.html'),
      },
    },
  },
})
