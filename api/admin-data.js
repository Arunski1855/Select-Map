// api/admin-data.js
// Admin read/write endpoint for the daily briefing review panel.
// Auth: Bearer {Firebase ID token} — the user's own Firebase auth token,
//       verified via Admin SDK and checked against allowedUsers.
// This endpoint uses the Admin SDK and therefore bypasses Firebase RTDB rules,
// so pendingUpdates and updateLog don't need to be added to the live rules.
//
// GET  /api/admin-data?action=pending&sport=basketball
//        → { items: [...] } from pendingUpdates/{sport}
// GET  /api/admin-data?action=updatelog&sport=basketball&programId=...
//        → { entries: [...] } from updateLog/{sport}/{programId} (last 20)
// POST /api/admin-data  { action:"approve", sport, briefingDate, updateIndex, update }
//        → writes one pending update live; removes it from pendingUpdates
// POST /api/admin-data  { action:"reject", sport, briefingDate, updateIndex }
//        → removes one entry from pendingUpdates without writing live
// POST /api/admin-data  { action:"undo", sport, programId, logId, logEntry }
//        → reverts the live change recorded in an updateLog entry

import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getAuth } from 'firebase-admin/auth';

function initAdmin() {
  if (!getApps().length) {
    initializeApp({
      credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
      databaseURL: process.env.VITE_FIREBASE_DATABASE_URL,
    });
  }
}

async function verifyAllowedUser(idToken) {
  initAdmin();
  const decoded = await getAuth().verifyIdToken(idToken);
  const email = decoded.email?.toLowerCase();
  if (!email) throw new Error('No email in token');
  const db = getDatabase();
  const snap = await db.ref('allowedUsers').once('value');
  const allowed = snap.exists()
    ? Object.values(snap.val()).map(v => (typeof v === 'string' ? v : v?.email || '').toLowerCase())
    : [];
  if (!allowed.includes(email)) throw new Error('Not in allowedUsers');
  return { email, db };
}

export default async function handler(req, res) {
  const idToken = (req.headers['authorization'] || '').replace(/^Bearer\s+/, '');
  if (!idToken) return res.status(401).json({ error: 'Missing token' });

  let email, db;
  try {
    ({ email, db } = await verifyAllowedUser(idToken));
  } catch (err) {
    return res.status(403).json({ error: 'Forbidden: ' + err.message });
  }

  // ── GET ─────────────────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    const { action, sport = 'basketball', programId } = req.query;

    if (action === 'pending') {
      const snap = await db.ref(`pendingUpdates/${sport}`).once('value');
      return res.status(200).json({ dates: snap.exists() ? snap.val() : {} });
    }

    if (action === 'updatelog') {
      if (!programId) return res.status(400).json({ error: 'programId required' });
      const snap = await db.ref(`updateLog/${sport}/${programId}`).limitToLast(20).once('value');
      const entries = [];
      if (snap.exists()) {
        snap.forEach(child => {
          entries.unshift({ id: child.key, ...child.val() });
        });
      }
      return res.status(200).json({ entries });
    }

    return res.status(400).json({ error: 'Unknown action' });
  }

  // ── POST ────────────────────────────────────────────────────────────────────
  if (req.method === 'POST') {
    const { action, sport = 'basketball', briefingDate, updateIndex, update, programId, logId, logEntry } = req.body ?? {};

    if (action === 'approve') {
      if (!briefingDate || updateIndex == null || !update)
        return res.status(400).json({ error: 'Missing fields for approve' });
      const pendRef = db.ref(`pendingUpdates/${sport}/${briefingDate}/items`);
      const snap = await pendRef.once('value');
      if (!snap.exists()) return res.status(404).json({ error: 'No pending items for that date' });
      const items = snap.val();
      if (!Array.isArray(items) || !items[updateIndex])
        return res.status(404).json({ error: 'Item not found' });

      // Write to live
      const { type } = update;
      const pid = update.programId;
      const programRef = db.ref(`programs/${sport}/${pid}`);
      const programSnap = await programRef.once('value');
      const current = programSnap.val() || {};

      if (type === 'ranking') {
        await db.ref(`updateLog/${sport}/${pid}`).push({
          type: 'ranking', field: 'ranking',
          oldValue: current.ranking ?? null, newValue: String(update.value),
          poll: update.poll ?? null, source: update.source ?? null,
          briefingDate, writtenAt: Date.now(), approvedBy: email,
        });
        await programRef.update({ ranking: String(update.value) });
        if (update.poll) {
          await db.ref(`rankingMetrics/${sport}/${pid}`).push({
            poll: update.poll, rank: update.value,
            pollEdition: update.pollEdition ?? null, record: update.record ?? null,
            publishedAt: update.publishedAt ?? briefingDate,
            source: update.source ?? null, addedAt: Date.now(), addedBy: email,
          });
        }
      } else if (type === 'result') {
        const logRef = await db.ref(`updateLog/${sport}/${pid}`).push({
          type: 'result', opponent: update.opponent, score: update.score,
          outcome: update.outcome, event: update.event ?? null,
          gameDate: update.gameDate ?? null, source: update.source ?? null,
          briefingDate, writtenAt: Date.now(), approvedBy: email,
        });
        await db.ref(`programs/${sport}/${pid}/gameResults`).push({
          opponent: update.opponent, score: update.score, outcome: update.outcome,
          event: update.event ?? null, gameDate: update.gameDate ?? null,
          standouts: update.standouts ?? [], source: update.source ?? null,
          addedAt: Date.now(), addedBy: email, logId: logRef.key,
        });
      }

      // Remove from pending
      const updated = items.filter((_, i) => i !== updateIndex);
      if (updated.length === 0) {
        await pendRef.parent.update({ items: null, status: 'done' });
      } else {
        await pendRef.set(updated);
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'reject') {
      if (!briefingDate || updateIndex == null)
        return res.status(400).json({ error: 'Missing fields for reject' });
      const pendRef = db.ref(`pendingUpdates/${sport}/${briefingDate}/items`);
      const snap = await pendRef.once('value');
      if (!snap.exists()) return res.status(404).json({ error: 'No pending items' });
      const items = snap.val();
      if (!Array.isArray(items)) return res.status(400).json({ error: 'Invalid items format' });
      const updated = items.filter((_, i) => i !== updateIndex);
      if (updated.length === 0) {
        await pendRef.parent.update({ items: null, status: 'rejected' });
      } else {
        await pendRef.set(updated);
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'undo') {
      if (!programId || !logId || !logEntry)
        return res.status(400).json({ error: 'Missing fields for undo' });
      const { type } = logEntry;
      if (type === 'ranking') {
        await db.ref(`programs/${sport}/${programId}`).update({
          ranking: logEntry.oldValue,
        });
        await db.ref(`updateLog/${sport}/${programId}/${logId}`).update({
          undoneAt: Date.now(), undoneBy: email,
        });
      } else if (type === 'result') {
        // Find the gameResults entry with this logId and remove it
        const grSnap = await db.ref(`programs/${sport}/${programId}/gameResults`).once('value');
        if (grSnap.exists()) {
          grSnap.forEach(child => {
            if (child.val().logId === logId) {
              db.ref(`programs/${sport}/${programId}/gameResults/${child.key}`).remove();
            }
          });
        }
        await db.ref(`updateLog/${sport}/${programId}/${logId}`).update({
          undoneAt: Date.now(), undoneBy: email,
        });
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unknown action' });
  }

  return res.status(405).end();
}
