import { Resend } from 'resend'
import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getDatabase } from 'firebase-admin/database'

// Initialize Firebase Admin once per cold start
function getAdminApp() {
  if (getApps().length > 0) return getApps()[0]
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  return initializeApp({
    credential: cert(serviceAccount),
    databaseURL: process.env.VITE_FIREBASE_DATABASE_URL || serviceAccount.databaseURL,
  })
}

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'ADI SEL3CT Map <noreply@example.com>'

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildEmail({ fromUser, actionText, targetName, dueDate, sport, hasAttachment }) {
  const fromName = esc(fromUser.split('@')[0])
  const sportLabel = esc((sport || 'basketball').toUpperCase())
  const safeAction = esc(actionText)
  const safeTarget = esc(targetName)
  const safeDue = esc(dueDate)
  const dueLine = safeDue
    ? `<tr><td style="padding:0 32px 0 32px;color:#999999;font-size:11px;font-family:'Arial Narrow',Arial,sans-serif;text-transform:uppercase;letter-spacing:1px;">Due</td></tr><tr><td style="padding:4px 32px 24px 32px;color:#E500A4;font-size:13px;font-family:'Arial Narrow',Arial,sans-serif;font-weight:700;letter-spacing:1px;">${safeDue}</td></tr>`
    : ''
  const attachLine = hasAttachment
    ? `<tr><td style="background:#111111;padding:0 32px 16px 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;"><span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:11px;color:#888888;text-transform:uppercase;letter-spacing:1px;">📎 &nbsp;File attached — open Select Map to view</span></td></tr>`
    : ''

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#000000;font-family:'Arial Narrow',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#000000;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">

        <!-- Header: magenta bar -->
        <tr><td style="background:#E500A4;padding:0;height:4px;"></td></tr>

        <!-- Logo row -->
        <tr>
          <td style="background:#0a0a0a;padding:24px 32px 20px 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;">
            <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:18px;font-weight:700;font-style:italic;text-transform:uppercase;letter-spacing:3px;color:#ffffff;">ADI SEL3CT</span>
            <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#E500A4;margin-left:12px;">${sportLabel}</span>
          </td>
        </tr>

        <!-- Eyebrow -->
        <tr>
          <td style="background:#111111;padding:20px 32px 0 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;">
            <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#555555;">Action Item · You Were Tagged</span>
          </td>
        </tr>

        <!-- Main headline -->
        <tr>
          <td style="background:#111111;padding:8px 32px 0 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;">
            <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:28px;font-weight:700;font-style:italic;text-transform:uppercase;letter-spacing:2px;color:#ffffff;line-height:1;">${fromName} TAGGED YOU</span>
          </td>
        </tr>

        <!-- School / target name -->
        <tr>
          <td style="background:#111111;padding:4px 32px 20px 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;">
            <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#E500A4;">${safeTarget}</span>
          </td>
        </tr>

        <!-- Action text box -->
        <tr>
          <td style="background:#111111;padding:0 32px 24px 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#000000;border-left:3px solid #E500A4;padding:16px 20px;">
                  <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:15px;color:#e0e0e0;line-height:1.5;">${safeAction}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Due date if present -->
        ${dueLine}

        <!-- Attachment indicator -->
        ${attachLine}

        <!-- CTA -->
        <tr>
          <td style="background:#111111;padding:0 32px 32px 32px;border-left:1px solid #1a1a1a;border-right:1px solid #1a1a1a;">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#E500A4;padding:0;">
                  <a href="https://adisel3ct.com" style="display:block;font-family:'Arial Narrow',Arial,sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#ffffff;text-decoration:none;padding:12px 24px;">OPEN SELECT MAP →</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#0a0a0a;border:1px solid #1a1a1a;border-top:none;padding:16px 32px;">
            <span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:10px;color:#333333;text-transform:uppercase;letter-spacing:1px;">ADI SEL3CT MAP · Sent by ${esc(fromUser)}</span>
          </td>
        </tr>

        <!-- Bottom magenta line -->
        <tr><td style="background:#E500A4;height:2px;"></td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function buildPlainText({ fromUser, actionText, targetName, dueDate, sport, hasAttachment }) {
  const fromName = fromUser.split('@')[0]
  const sportLabel = (sport || 'basketball').toUpperCase()
  let text = `ADI SEL3CT ${sportLabel}\n`
  text += `Action Item — You Were Tagged\n\n`
  text += `${fromName.toUpperCase()} TAGGED YOU`
  if (targetName) text += ` · ${targetName}`
  text += `\n\n${actionText}`
  if (dueDate) text += `\n\nDue: ${dueDate}`
  if (hasAttachment) text += `\n\n[File attached — open Select Map to view]`
  text += `\n\nOpen the map: https://adisel3ct.com\n`
  text += `\nSent by ${fromUser}`
  return text
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // Require Firebase Admin to be configured before accepting any request
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    return res.status(503).json({ error: 'Server auth not configured' })
  }

  // 1. Verify Firebase Auth ID token from Authorization header
  const authHeader = req.headers.authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!idToken) {
    return res.status(401).json({ error: 'Missing auth token' })
  }

  let callerEmail
  try {
    const app = getAdminApp()
    const decoded = await getAuth(app).verifyIdToken(idToken)
    callerEmail = decoded.email?.toLowerCase()
    if (!callerEmail) throw new Error('No email in token')
  } catch {
    return res.status(401).json({ error: 'Invalid auth token' })
  }

  // 2. Verify caller and recipient are both on the allowedUsers list
  const { toEmail, fromUser, actionText, targetName, dueDate, sport, hasAttachment } = req.body

  if (!toEmail || !fromUser || !actionText) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  // fromUser in the body must match the authenticated caller
  if (fromUser.toLowerCase() !== callerEmail) {
    return res.status(403).json({ error: 'fromUser does not match authenticated user' })
  }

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

  if (!process.env.RESEND_API_KEY) {
    return res.status(503).json({ error: 'Email not configured' })
  }

  // 3. Send email
  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: toEmail,
      subject: `${callerEmail.split('@')[0]} tagged you on an action item${targetName ? ` · ${targetName}` : ''}`,
      html: buildEmail({ fromUser: callerEmail, actionText, targetName, dueDate, sport, hasAttachment }),
      text: buildPlainText({ fromUser: callerEmail, actionText, targetName, dueDate, sport, hasAttachment }),
    })

    if (error) {
      console.error('Resend error:', error)
      return res.status(400).json({ error: error.message })
    }

    return res.status(200).json({ id: data.id })
  } catch (err) {
    console.error('Send notification error:', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
