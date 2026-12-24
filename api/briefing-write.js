// api/briefing-write.js
// Narrow endpoint for the adiSEL3CT daily briefing reader.
// Called by the daily scheduled Claude task after it parses the briefing.
//
// Security model:
//   - Bearer token in Authorization header must equal BRIEFING_WRITE_SECRET (env var).
//   - Accepts only "ranking" and "result" update types.
//   - Validates programId against the live Firebase program list on every call.
//   - Logs old values to updateLog/{sport}/{programId}/{date} before any write.
//   - Confident updates (clear program match, clean data) write to live profiles.
//   - Uncertain updates write to pendingUpdates/{sport}/{date} for Dash to approve.
//
// ENV VARS REQUIRED (Vercel):
//   BRIEFING_WRITE_SECRET        — shared secret; also set in this Claude project's environment
//   FIREBASE_SERVICE_ACCOUNT     — JSON string of Firebase Admin SDK service account key (already set)
//   VITE_FIREBASE_DATABASE_URL   — Realtime Database URL (already set for all environments)

import { timingSafeEqual } from 'crypto';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';

const ALLOWED_SPORTS = new Set(['basketball']);
const ALLOWED_UPDATE_TYPES = new Set(['ranking', 'result']);
const BRIEFING_SUBJECT_PREFIX = 'adiSEL3CT Briefing:';
const MAX_UPDATES_PER_CALL = 50;

function getDb() {
  if (!getApps().length) {
    initializeApp({
      credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)),
      databaseURL: process.env.VITE_FIREBASE_DATABASE_URL,
    });
  }
  return getDatabase();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  // ── Auth (constant-time comparison) ─────────────────────────────────────────
  const provided = (req.headers['authorization'] || '').replace(/^Bearer\s+/, '');
  const expected = process.env.BRIEFING_WRITE_SECRET || '';
  const match = provided.length > 0 &&
    expected.length > 0 &&
    provided.length === expected.length &&
    timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  if (!match) return res.status(401).json({ error: 'Unauthorized' });

  // ── Input validation ────────────────────────────────────────────────────────
  const { updates, briefingDate, briefingSubject, sport = 'basketball' } = req.body ?? {};

  if (!Array.isArray(updates) || updates.length === 0)
    return res.status(400).json({ error: 'updates must be a non-empty array' });
  if (updates.length > MAX_UPDATES_PER_CALL)
    return res.status(400).json({ error: `Too many updates in one call (max ${MAX_UPDATES_PER_CALL})` });
  if (!ALLOWED_SPORTS.has(sport))
    return res.status(400).json({ error: `sport must be one of: ${[...ALLOWED_SPORTS].join(', ')}` });
  if (!briefingDate || !/^\d{4}-\d{2}-\d{2}$/.test(briefingDate))
    return res.status(400).json({ error: 'briefingDate must be YYYY-MM-DD' });
  // Guard against spoofed subjects — the scheduled task also validates sender ≡ recipient
  if (!briefingSubject || !briefingSubject.startsWith(BRIEFING_SUBJECT_PREFIX))
    return res.status(400).json({ error: 'briefingSubject does not match expected pattern' });

  // ── Load live program list ───────────────────────────────────────────────────
  const db = getDb();
  const programsSnap = await db.ref(`programs/${sport}`).once('value');
  if (!programsSnap.exists())
    return res.status(500).json({ error: 'Could not load programs list' });

  const programs = programsSnap.val();
  const validIds = new Set(
    Object.entries(programs)
      .filter(([, p]) => !p.isArchived)
      .map(([id]) => id)
  );

  // ── Process updates ─────────────────────────────────────────────────────────
  const written = [];
  const pending = [];
  const errors = [];

  for (const update of updates) {
    const { type, programId, source, confident } = update;

    if (!ALLOWED_UPDATE_TYPES.has(type)) {
      errors.push({ update, reason: `Unknown type: ${type}` });
      continue;
    }

    // Unknown program → pending for manual match
    if (!validIds.has(programId)) {
      pending.push({ ...update, reason: 'programId not found in live program list' });
      continue;
    }

    if (type === 'ranking') {
      if (!update.value && update.value !== 0) {
        errors.push({ update, reason: 'ranking update missing value' });
        continue;
      }
    }

    if (type === 'result') {
      if (!update.opponent || !update.score) {
        errors.push({ update, reason: 'result update requires opponent and score' });
        continue;
      }
    }

    if (confident) {
      try {
        await writeLive({ db, sport, update, briefingDate, programs });
        written.push({ programId, type });
      } catch (err) {
        errors.push({ update, reason: err.message });
      }
    } else {
      pending.push(update);
    }
  }

  // ── Write pending batch ─────────────────────────────────────────────────────
  if (pending.length > 0) {
    await db.ref(`pendingUpdates/${sport}/${briefingDate}`).update({
      items: pending,
      briefingSubject,
      updatedAt: Date.now(),
      status: 'pending',
    });
  }

  return res.status(200).json({ written: written.length, pending: pending.length, errors });
}

// ── Live write with undo log ─────────────────────────────────────────────────
async function writeLive({ db, sport, update, briefingDate, programs }) {
  const { type, programId, source } = update;
  const programRef = db.ref(`programs/${sport}/${programId}`);
  const current = programs[programId];

  if (type === 'ranking') {
    // Log old value before overwriting
    await db.ref(`updateLog/${sport}/${programId}`).push({
      type: 'ranking',
      field: 'ranking',
      oldValue: current.ranking ?? null,
      newValue: String(update.value),
      poll: update.poll ?? null,
      pollEdition: update.pollEdition ?? null,
      source: source ?? null,
      briefingDate,
      writtenAt: Date.now(),
    });
    await programRef.update({ ranking: String(update.value) });

    // Also record in rankingMetrics for history
    if (update.poll) {
      await db.ref(`rankingMetrics/${sport}/${programId}`).push({
        poll: update.poll,
        rank: update.value,
        pollEdition: update.pollEdition ?? null,
        record: update.record ?? null,
        publishedAt: update.publishedAt ?? briefingDate,
        source: source ?? null,
        addedAt: Date.now(),
        addedBy: 'briefing-reader',
      });
    }
  }

  if (type === 'result') {
    // Results append only — no old value to overwrite, but log anyway for undo
    const logEntry = {
      type: 'result',
      opponent: update.opponent,
      score: update.score,
      outcome: update.outcome,
      event: update.event ?? null,
      gameDate: update.gameDate ?? null,
      source: source ?? null,
      briefingDate,
      writtenAt: Date.now(),
    };
    const logRef = await db.ref(`updateLog/${sport}/${programId}`).push(logEntry);

    // Write to gameResults (push list under the program node, covered by programs rule)
    await db.ref(`programs/${sport}/${programId}/gameResults`).push({
      opponent: update.opponent,
      score: update.score,
      outcome: update.outcome,         // 'W' | 'L'
      event: update.event ?? null,
      gameDate: update.gameDate ?? null,
      standouts: update.standouts ?? [],
      source: source ?? null,
      addedAt: Date.now(),
      addedBy: 'briefing-reader',
      logId: logRef.key,               // links to updateLog for undo
    });
  }
}
