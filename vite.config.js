import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Relative paths so the build works from any static host or subfolder (e.g. GitHub Pages).
  base: './',
  // `npm run dev:phone` serves HTTPS so the phone camera (getUserMedia) is allowed.
  plugins: [react(), mode === 'phone' && basicSsl()],
}))
