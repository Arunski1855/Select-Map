// api/test/stub-briefing-write.js
// Local test for the briefing-write endpoint logic.
// Run with: node --input-type=module < api/test/stub-briefing-write.js
// Does NOT hit Firebase or Vercel — exercises the validation and routing logic only.

// ── Stub env vars ────────────────────────────────────────────────────────────
process.env.BRIEFING_WRITE_SECRET = 'test-secret-do-not-use-in-prod';

// ── Minimal in-memory Firebase stub ─────────────────────────────────────────
const store = {};
const updateLog = {};
const pendingUpdates = {};

function ref(path) {
  return {
    async once(event) {
      const val = get(store, path);
      return { exists: () => val != null, val: () => val };
    },
    async update(data) { set(store, path, { ...get(store, path), ...data }); },
    push(data) {
      const key = `auto_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      set(store, `${path}/${key}`, data);
      return { key };
    },
  };
}

function get(obj, path) {
  return path.split('/').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : null), obj);
}
function set(obj, path, val) {
  const keys = path.split('/');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    cur[keys[i]] = cur[keys[i]] || {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = val;
}

// ── Seed stubbed programs ─────────────────────────────────────────────────────
set(store, 'programs/basketball', {
  'columbus-hs': { name: 'Columbus High School', city: 'Miami', state: 'FL', gender: 'Boys', ranking: '#18', isArchived: false },
  'spire-academy': { name: 'Spire Academy', city: 'Geneva', state: 'OH', gender: 'Boys', ranking: '#5', isArchived: false },
  'prolific-prep': { name: 'Prolific Prep', city: 'Fort Lauderdale', state: 'FL', gender: 'Boys', ranking: '#2', isArchived: false },
  'petersburg-hs': { name: 'Petersburg High School', city: 'Petersburg', state: 'VA', gender: 'Boys', ranking: '50', isArchived: false },
  'old-archived': { name: 'Old School', isArchived: true },
});

// ── Inline handler (mimics api/briefing-write.js without firebase-admin) ──────
const ALLOWED_SPORTS = new Set(['basketball']);
const ALLOWED_UPDATE_TYPES = new Set(['ranking', 'result']);
const BRIEFING_SUBJECT_PREFIX = 'adiSEL3CT Briefing:';

async function handler(req) {
  if (req.method !== 'POST') return { status: 405, body: { error: 'Method not allowed' } };

  const auth = (req.headers['authorization'] || '').replace(/^Bearer\s+/, '');
  if (!auth || auth !== process.env.BRIEFING_WRITE_SECRET)
    return { status: 401, body: { error: 'Unauthorized' } };

  const { updates, briefingDate, briefingSubject, sport = 'basketball' } = req.body ?? {};
  if (!Array.isArray(updates) || updates.length === 0)
    return { status: 400, body: { error: 'updates must be a non-empty array' } };
  if (!ALLOWED_SPORTS.has(sport))
    return { status: 400, body: { error: 'sport must be one of: basketball' } };
  if (!briefingDate || !/^\d{4}-\d{2}-\d{2}$/.test(briefingDate))
    return { status: 400, body: { error: 'briefingDate must be YYYY-MM-DD' } };
  if (!briefingSubject || !briefingSubject.startsWith(BRIEFING_SUBJECT_PREFIX))
    return { status: 400, body: { error: 'briefingSubject does not match expected pattern' } };

  const programsSnap = await ref(`programs/${sport}`).once('value');
  const programs = programsSnap.val();
  const validIds = new Set(
    Object.entries(programs)
      .filter(([, p]) => !p.isArchived)
      .map(([id]) => id)
  );

  const written = [];
  const pending = [];
  const errors = [];

  for (const update of updates) {
    const { type, programId, source, confident } = update;
    if (!ALLOWED_UPDATE_TYPES.has(type)) { errors.push({ update, reason: `Unknown type: ${type}` }); continue; }
    if (!validIds.has(programId)) { pending.push({ ...update, reason: 'programId not found in live program list' }); continue; }
    if (type === 'ranking' && !update.value && update.value !== 0) { errors.push({ update, reason: 'ranking update missing value' }); continue; }
    if (type === 'result' && (!update.opponent || !update.score)) { errors.push({ update, reason: 'result update requires opponent and score' }); continue; }

    if (confident) {
      // Simulate write
      const current = programs[programId];
      if (type === 'ranking') {
        const logKey = `log_${Date.now()}`;
        set(store, `updateLog/basketball/${programId}/${logKey}`, {
          type: 'ranking', oldValue: current.ranking, newValue: String(update.value),
          poll: update.poll, briefingDate, writtenAt: Date.now(),
        });
        set(store, `programs/basketball/${programId}/ranking`, String(update.value));
        // Update our local copy so subsequent reads see the new value
        programs[programId].ranking = String(update.value);
      } else if (type === 'result') {
        const hKey = `result_${Date.now()}`;
        set(store, `programs/basketball/${programId}/historicals/${hKey}`, {
          opponent: update.opponent, score: update.score, outcome: update.outcome,
          event: update.event, gameDate: update.gameDate, standouts: update.standouts ?? [],
          source, addedBy: 'briefing-reader',
        });
      }
      written.push({ programId, type });
    } else {
      pending.push(update);
    }
  }

  if (pending.length > 0) {
    set(store, `pendingUpdates/basketball/${briefingDate}`, { items: pending, briefingSubject, status: 'pending' });
  }

  return { status: 200, body: { written: written.length, pending: pending.length, errors } };
}

// ── Run tests ─────────────────────────────────────────────────────────────────
let pass = 0, fail = 0;

function assert(label, cond, got) {
  if (cond) { console.log(`  ✓ ${label}`); pass++; }
  else { console.error(`  ✗ ${label}`, got !== undefined ? `(got: ${JSON.stringify(got)})` : ''); fail++; }
}

async function run() {
  console.log('\nadiSEL3CT briefing-write endpoint tests\n');

  // 1. Wrong auth
  {
    console.log('1. Auth guard');
    const r = await handler({ method: 'POST', headers: { authorization: 'Bearer wrong' }, body: { updates: [], briefingDate: '2026-12-23', briefingSubject: 'adiSEL3CT Briefing: X', sport: 'basketball' } });
    assert('rejects wrong token', r.status === 401, r.status);
    const r2 = await handler({ method: 'POST', headers: {}, body: {} });
    assert('rejects missing token', r2.status === 401, r2.status);
  }

  // 2. Input validation
  {
    console.log('\n2. Input validation');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r1 = await handler({ method: 'POST', headers: auth, body: { updates: [], briefingDate: '2026-12-23', briefingSubject: 'adiSEL3CT Briefing: X', sport: 'basketball' } });
    assert('rejects empty updates', r1.status === 400, r1.status);
    const r2 = await handler({ method: 'POST', headers: auth, body: { updates: [{}], briefingDate: 'bad', briefingSubject: 'adiSEL3CT Briefing: X', sport: 'basketball' } });
    assert('rejects bad date format', r2.status === 400, r2.status);
    const r3 = await handler({ method: 'POST', headers: auth, body: { updates: [{}], briefingDate: '2026-12-23', briefingSubject: 'Spoofed Subject', sport: 'basketball' } });
    assert('rejects wrong subject prefix', r3.status === 400, r3.status);
  }

  // 3. Confident ranking update (clear match)
  {
    console.log('\n3. Confident ranking update');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r = await handler({
      method: 'POST', headers: auth,
      body: {
        updates: [{
          type: 'ranking', programId: 'columbus-hs', value: '#16',
          poll: 'USA TODAY Super 25 Boys', pollEdition: 'Week 3',
          source: 'USA TODAY, Dec 21', confident: true,
        }],
        briefingDate: '2026-12-22',
        briefingSubject: 'adiSEL3CT Briefing: Tuesday, December 22, 2026',
        sport: 'basketball',
      },
    });
    assert('returns 200', r.status === 200, r.status);
    assert('written count = 1', r.body.written === 1, r.body.written);
    assert('pending count = 0', r.body.pending === 0, r.body.pending);
    const newRank = get(store, 'programs/basketball/columbus-hs/ranking');
    assert('ranking updated in store', newRank === '#16', newRank);
    const logRoot = get(store, 'updateLog/basketball/columbus-hs');
    const logEntry = Object.values(logRoot || {})[0];
    assert('log entry created', !!logEntry, logEntry);
    assert('log entry has old value #18', logEntry?.oldValue === '#18', logEntry?.oldValue);
  }

  // 4. Unknown programId → pending
  {
    console.log('\n4. Unknown programId → pending');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r = await handler({
      method: 'POST', headers: auth,
      body: {
        updates: [{ type: 'ranking', programId: 'unknown-school', value: '#7', confident: true }],
        briefingDate: '2026-12-22',
        briefingSubject: 'adiSEL3CT Briefing: Tuesday, December 22, 2026',
        sport: 'basketball',
      },
    });
    assert('returns 200', r.status === 200, r.status);
    assert('written = 0', r.body.written === 0, r.body.written);
    assert('pending = 1', r.body.pending === 1, r.body.pending);
    const pend = get(store, 'pendingUpdates/basketball/2026-12-22');
    assert('pendingUpdates written', pend?.status === 'pending', pend?.status);
  }

  // 5. Uncertain update (confident: false) → pending even for valid programId
  {
    console.log('\n5. Uncertain update → pending');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r = await handler({
      method: 'POST', headers: auth,
      body: {
        updates: [{ type: 'ranking', programId: 'spire-academy', value: '#1', confident: false,
          reason: 'Firebase has #5 but USA TODAY says #1 — verify poll before overwriting' }],
        briefingDate: '2026-12-22',
        briefingSubject: 'adiSEL3CT Briefing: Tuesday, December 22, 2026',
        sport: 'basketball',
      },
    });
    assert('returns 200', r.status === 200, r.status);
    assert('written = 0', r.body.written === 0, r.body.written);
    assert('pending = 1', r.body.pending === 1, r.body.pending);
    // Spire ranking in store should still be #5
    const rank = get(store, 'programs/basketball/spire-academy/ranking');
    assert('spire ranking not changed', rank === '#5', rank);
  }

  // 6. Confident result write
  {
    console.log('\n6. Confident result write');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r = await handler({
      method: 'POST', headers: auth,
      body: {
        updates: [{
          type: 'result', programId: 'columbus-hs',
          opponent: 'Millennium', score: '70-59', outcome: 'W',
          event: 'City of Palms Classic', gameDate: '2026-12-19',
          standouts: [{ player: 'Tai Bell', line: '19 pts, 7 ast, 5 reb' }, { player: 'Martin Sibal', line: '17 pts, 13 reb' }],
          source: 'MaxPreps, Dec 19', confident: true,
        }],
        briefingDate: '2026-12-20',
        briefingSubject: 'adiSEL3CT Briefing: Sunday, December 20, 2026',
        sport: 'basketball',
      },
    });
    assert('returns 200', r.status === 200, r.status);
    assert('written = 1', r.body.written === 1, r.body.written);
    const hist = get(store, 'programs/basketball/columbus-hs/historicals');
    const entry = Object.values(hist || {})[0];
    assert('historical entry written', entry?.opponent === 'Millennium', entry?.opponent);
    assert('historical has standouts', Array.isArray(entry?.standouts), entry?.standouts);
  }

  // 7. Archived program is rejected
  {
    console.log('\n7. Archived program → pending');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r = await handler({
      method: 'POST', headers: auth,
      body: {
        updates: [{ type: 'ranking', programId: 'old-archived', value: '#1', confident: true }],
        briefingDate: '2026-12-22',
        briefingSubject: 'adiSEL3CT Briefing: Tuesday, December 22, 2026',
        sport: 'basketball',
      },
    });
    assert('archived → pending (not written)', r.body.written === 0 && r.body.pending === 1, r.body);
  }

  // 8. Mixed batch: some confident, some not, one unknown
  {
    console.log('\n8. Mixed batch');
    const auth = { authorization: `Bearer ${process.env.BRIEFING_WRITE_SECRET}` };
    const r = await handler({
      method: 'POST', headers: auth,
      body: {
        updates: [
          { type: 'ranking', programId: 'petersburg-hs', value: '#19', poll: 'USA TODAY Super 25 Boys', source: 'USA TODAY, Dec 21', confident: true },
          { type: 'ranking', programId: 'unknown-x', value: '#5', confident: false },
          { type: 'result', programId: 'petersburg-hs', opponent: 'Oak Hill Academy', score: '75-70', outcome: 'W', event: 'VSU Multipurpose Center', gameDate: '2026-12-19', source: 'On3, Dec 19', confident: true },
        ],
        briefingDate: '2026-12-21',
        briefingSubject: 'adiSEL3CT Briefing: Monday, December 21, 2026',
        sport: 'basketball',
      },
    });
    assert('returns 200', r.status === 200, r.status);
    assert('written = 2', r.body.written === 2, r.body.written);
    assert('pending = 1', r.body.pending === 1, r.body.pending);
    const rank = get(store, 'programs/basketball/petersburg-hs/ranking');
    assert('petersburg ranking updated to #19', rank === '#19', rank);
    const hist = get(store, 'programs/basketball/petersburg-hs/historicals');
    assert('petersburg result written', !!hist && Object.values(hist).some(e => e.opponent === 'Oak Hill Academy'), !!hist);
  }

  console.log(`\n${pass + fail} tests: ${pass} passed, ${fail} failed\n`);
  if (fail > 0) process.exit(1);
}

run().catch(err => { console.error(err); process.exit(1); });
