import { del } from '@vercel/blob'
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

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const { pathname } = req.body || {}
  if (!pathname) return res.status(400).json({ error: 'Missing pathname' })

  const authHeader = req.headers.authorization
  const idToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!idToken) return res.status(401).json({ error: 'Not authenticated' })

  const app = getAdminApp()
  let decoded
  try {
    decoded = await getAuth(app).verifyIdToken(idToken)
  } catch {
    return res.status(401).json({ error: 'Invalid token' })
  }
  const email = decoded.email?.toLowerCase()
  if (!email) return res.status(401).json({ error: 'No email in token' })

  const db = getDatabase(app)
  const snap = await db.ref('allowedUsers').get()
  const data = snap.val() || {}
  const allowed = Object.values(data).some(u => (u.email || '').toLowerCase() === email)
  if (!allowed) return res.status(403).json({ error: 'Not authorized' })

  try {
    await del(pathname)
  } catch (err) {
    // Not a fatal error if file already gone
    console.error('Blob delete error:', err.message)
  }

  return res.status(200).json({ ok: true })
}
