import { handleUpload } from '@vercel/blob/client'
import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getDatabase } from 'firebase-admin/database'

function getAdminApp() {
  if (getApps().length > 0) return getApps()[0]
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  return initializeApp({
    credential: cert(serviceAccount),
    databaseURL: process.env.VITE_FIREBASE_DATABASE_URL || serviceAccount.databaseURL,
  })
}

const ALLOWED_CONTENT_TYPES = [
  'application/pdf',
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]
const MAX_BYTES = 10 * 1024 * 1024

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  try {
    const body = req.body
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        const idToken = clientPayload
        if (!idToken) throw new Error('Not authenticated')

        const app = getAdminApp()
        let decoded
        try {
          decoded = await getAuth(app).verifyIdToken(idToken)
        } catch {
          throw new Error('Invalid auth token')
        }
        const email = decoded.email?.toLowerCase()
        if (!email) throw new Error('No email in token')

        const db = getDatabase(app)
        const snap = await db.ref('allowedUsers').get()
        const data = snap.val() || {}
        const allowed = Object.values(data).some(u =>
          (u.email || '').toLowerCase() === email
        )
        if (!allowed) throw new Error('Not authorized')

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
        }
      },
      onUploadCompleted: async () => {
        // Client updates Firebase RTDB directly after upload
      },
    })
    return res.status(200).json(jsonResponse)
  } catch (err) {
    const msg = err.message || ''
    if (msg.includes('No blob credentials') || msg.includes('BLOB_READ_WRITE_TOKEN')) {
      return res.status(503).json({ error: 'File storage not configured' })
    }
    return res.status(400).json({ error: err.message })
  }
}
