import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Every text on a page goes through src/lang, which has the Malay translation.
  plugins: [
    react({ jsxImportSource: '/src/lang' }),
    // npm run phone: phones on the same Wi-Fi can open the website. The camera (AR) needs https.
    mode === 'phone' && basicSsl(),
  ],
}))
