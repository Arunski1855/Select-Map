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

function sanitizeEmailForKey(email) {
  return email.replace(/\./g, '_dot_').replace(/@/g, '_at_').toLowerCase()
}

// Stable short key from an endpoint URL (last path segment, truncated)
function endpointToKey(endpoint) {
  try {
    const url = new URL(endpoint)
    const seg = url.pathname.split('/').filter(Boolean).pop() || ''
    return seg.slice(-24).replace(/[^a-zA-Z0-9_-]/g, '_')
  } catch {
    return 'device'
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    return res.status(503).json({ error: 'Server not configured' })
  }

  const authHeader = req.headers.authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!idToken) return res.status(401).json({ error: 'Missing auth token' })

  let userEmail
  try {
    const app = getAdminApp()
    const decoded = await getAuth(app).verifyIdToken(idToken)
    userEmail = decoded.email?.toLowerCase()
    if (!userEmail) throw new Error('No email')
  } catch {
    return res.status(401).json({ error: 'Invalid token' })
  }

  const { subscription } = req.body
  if (!subscription?.endpoint || !subscription?.keys) {
    return res.status(400).json({ error: 'Invalid subscription object' })
  }

  try {
    const app = getAdminApp()
    const db = getDatabase(app)
    const userKey = sanitizeEmailForKey(userEmail)
    const deviceKey = endpointToKey(subscription.endpoint)
    // Issue 6: store per-device so enabling on a laptop doesn't disable the phone
    await db.ref(`pushSubscriptions/${userKey}/${deviceKey}`).set({
      ...subscription,
      deviceKey,
      updatedAt: Date.now(),
    })
    return res.status(200).json({ ok: true, deviceKey })
  } catch (err) {
    console.error('save-push-subscription error:', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
