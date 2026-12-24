import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // Redirect all ../firebase imports to the stub module
      { find: /^(.*)\/firebase$/, replacement: resolve(__dirname, 'src/test/firebase.mock.js') }
    ]
  },
  build: {
    rollupOptions: {
      input: { test: resolve(__dirname, 'test.html') }
    }
  }
})
