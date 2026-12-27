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

// Extract bare email address from "Display Name <email@domain>" format
function extractEmail(value) {
  if (!value) return 'admin@adisel3ct.com'
  const match = value.match(/<([^>]+)>/)
  return match ? match[1] : value.trim()
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  // Issue 1: use VITE_VAPID_PUBLIC_KEY (available in Vercel serverless) + VAPID_PRIVATE_KEY
  const vapidPublic = process.env.VITE_VAPID_PUBLIC_KEY
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || !vapidPublic || !vapidPrivate) {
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

  // Issue 4: verify both caller and recipient are in allowedUsers
  try {
    const app = getAdminApp()
    const db = getDatabase(app)
    const snap = await db.ref('allowedUsers').get()
    const allowedEmails = new Set()
    if (snap.exists()) {
      snap.forEach(child => {
        const v = child.val()
        const email = (typeof v === 'string' ? v : v?.email || '').toLowerCase()
        if (email) allowedEmails.add(email)
      })
    }
    if (!allowedEmails.has(callerEmail)) {
      return res.status(403).json({ error: 'Caller not in allowed users' })
    }
    if (!allowedEmails.has(toEmail.toLowerCase())) {
      return res.status(403).json({ error: 'Recipient not in allowed users' })
    }
  } catch (err) {
    console.error('allowedUsers check failed:', err)
    return res.status(500).json({ error: 'Auth check failed' })
  }

  // Issue 6: look up ALL subscriptions for the recipient (one per device endpoint)
  let subscriptions = []
  try {
    const app = getAdminApp()
    const db = getDatabase(app)
    const key = sanitizeEmailForKey(toEmail.toLowerCase())
    const snap = await db.ref(`pushSubscriptions/${key}`).get()
    if (!snap.exists()) return res.status(200).json({ skipped: 'no subscription' })
    const data = snap.val()
    // Support both legacy single-subscription and new per-device map
    if (data.endpoint) {
      subscriptions = [data]
    } else {
      subscriptions = Object.values(data).filter(v => v && v.endpoint)
    }
  } catch (err) {
    console.error('send-push lookup error:', err)
    return res.status(500).json({ error: 'DB error' })
  }

  if (subscriptions.length === 0) return res.status(200).json({ skipped: 'no subscription' })

  const senderName = (fromUser || '').split('@')[0].toUpperCase()
  const sportLabel = (sport || 'BASKETBALL').toUpperCase()

  const payload = JSON.stringify({
    title: `ADI SEL3CT ${sportLabel}`,
    body: `${senderName} tagged you${targetName ? ` · ${targetName}` : ''}: "${actionText}"`,
    tag: `sel3ct-action-${Date.now()}`,
    url: 'https://www.adisel3ct.com',
  })

  // Issue 3: use bare mailto or https URL for VAPID subject
  const vapidSubject = `mailto:${extractEmail(process.env.RESEND_FROM_EMAIL) || 'admin@adisel3ct.com'}`

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate)

  let sent = 0
  const expiredKeys = []

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(sub, payload)
      sent++
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        expiredKeys.push(sub.deviceKey)
      } else {
        console.error('send-push error:', err)
      }
    }
  }

  // Clean up expired subscriptions
  if (expiredKeys.length > 0) {
    try {
      const app = getAdminApp()
      const db = getDatabase(app)
      const key = sanitizeEmailForKey(toEmail.toLowerCase())
      for (const dk of expiredKeys) {
        if (dk) await db.ref(`pushSubscriptions/${key}/${dk}`).remove()
      }
    } catch {}
  }

  return res.status(200).json({ sent, skipped: subscriptions.length - sent - expiredKeys.length })
}
