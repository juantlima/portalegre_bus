import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base "./" para o site funcionar em qualquer pasta (GitHub Pages, Netlify, etc.)
export default defineConfig({
  base: './',
  plugins: [react()],
})
