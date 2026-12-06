import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import offlineSW from './plastic-hell/offline-sw.js'

export default defineConfig({
  plugins: [react(), offlineSW()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        plastic: resolve(__dirname, 'plastic-hell/index.html'),
      },
    },
  },
})
