import { get } from '@vercel/blob'
import { Readable } from 'node:stream'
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

async function checkAllowedUser(adminApp, email) {
  const db = getDatabase(adminApp)
  const snap = await db.ref('allowedUsers').get()
  const data = snap.val() || {}
  return Object.values(data).some(u => (u.email || '').toLowerCase() === email)
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const { pathname } = req.query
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

  const allowed = await checkAllowedUser(app, email)
  if (!allowed) return res.status(403).json({ error: 'Not authorized' })

  let result
  try {
    result = await get(pathname, { access: 'private' })
  } catch (err) {
    const msg = err.message || ''
    if (msg.includes('No blob credentials') || msg.includes('BLOB_READ_WRITE_TOKEN')) {
      return res.status(503).json({ error: 'File storage not configured' })
    }
    return res.status(404).json({ error: 'File not found' })
  }

  if (!result) return res.status(404).json({ error: 'File not found' })
  if (result.statusCode !== 200) return res.status(result.statusCode).json({ error: 'File unavailable' })

  const filename = pathname.split('/').pop().replace(/^[^_]+_/, '') // strip timestamp prefix
  res.setHeader('Content-Type', result.blob.contentType || 'application/octet-stream')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'private, no-cache')
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`)

  Readable.fromWeb(result.stream).pipe(res)
}
