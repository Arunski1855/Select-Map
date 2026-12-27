import webpush from 'web-push'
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

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return res.status(503).json({ error: 'Server not configured' })
  }

  const authHeader = req.headers.authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!idToken) return res.status(401).json({ error: 'Missing auth token' })

  let callerEmail
  try {
    const app = getAdminApp()
    const decoded = await getAuth(app).verifyIdToken(idToken)
    callerEmail = decoded.email?.toLowerCase()
    if (!callerEmail) throw new Error('No email')
  } catch {
    return res.status(401).json({ error: 'Invalid token' })
  }

  const { toEmail, fromUser, actionText, targetName, sport } = req.body
  if (!toEmail || !fromUser || !actionText) {
    return res.status(400).json({ error: 'Missing required fields' })
  }
  if (fromUser.toLowerCase() !== callerEmail) {
    return res.status(403).json({ error: 'fromUser mismatch' })
  }

  // Look up recipient's push subscription
  let subscription
  try {
    const app = getAdminApp()
    const db = getDatabase(app)
    const key = sanitizeEmailForKey(toEmail.toLowerCase())
    const snap = await db.ref(`pushSubscriptions/${key}`).get()
    if (!snap.exists()) return res.status(200).json({ skipped: 'no subscription' })
    subscription = snap.val().subscription
  } catch (err) {
    console.error('send-push lookup error:', err)
    return res.status(500).json({ error: 'DB error' })
  }

  const senderName = (fromUser || '').split('@')[0].toUpperCase()
  const sportLabel = (sport || 'BASKETBALL').toUpperCase()

  const payload = JSON.stringify({
    title: `ADI SEL3CT ${sportLabel}`,
    body: `${senderName} tagged you${targetName ? ` · ${targetName}` : ''}: "${actionText}"`,
    tag: `sel3ct-action-${Date.now()}`,
    url: 'https://www.adisel3ct.com',
  })

  try {
    webpush.setVapidDetails(
      `mailto:${process.env.RESEND_FROM_EMAIL || 'admin@adisel3ct.com'}`,
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    )
    await webpush.sendNotification(subscription, payload)
    return res.status(200).json({ ok: true })
  } catch (err) {
    if (err.statusCode === 410 || err.statusCode === 404) {
      // Subscription expired/gone — clean it up
      try {
        const app = getAdminApp()
        const db = getDatabase(app)
        const key = sanitizeEmailForKey(toEmail.toLowerCase())
        await db.ref(`pushSubscriptions/${key}`).remove()
      } catch {}
      return res.status(200).json({ skipped: 'subscription expired' })
    }
    console.error('send-push error:', err)
    return res.status(500).json({ error: 'Push failed' })
  }
}
