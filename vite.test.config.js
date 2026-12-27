import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // Redirect all ../firebase imports to the stub module
      { find: /^(.*)\/firebase$/, replacement: resolve(__dirname, 'src/test/firebase.mock.js') },
      // Stub Vercel Blob client upload
      { find: '@vercel/blob/client', replacement: resolve(__dirname, 'src/test/blob.mock.js') },
      // Stub firebase/database (used in dynamic imports for CSV export)
      { find: 'firebase/database', replacement: resolve(__dirname, 'src/test/firebase-database.mock.js') },
      // Stub firebase/app and firebase/auth (may be imported transitively)
      { find: 'firebase/app', replacement: resolve(__dirname, 'src/test/firebase-database.mock.js') },
      { find: 'firebase/auth', replacement: resolve(__dirname, 'src/test/firebase-database.mock.js') },
    ]
  },
  build: {
    rollupOptions: {
      input: {
        test: resolve(__dirname, 'test.html'),
        'test-app': resolve(__dirname, 'test-app.html'),
      }
    }
  }
})
