import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Every text on a page goes through src/lang, which has the Malay translation.
  plugins: [react({ jsxImportSource: '/src/lang' })],
})
