/**
 * Migrate basketball tier names to new Sel3ct brand tiers
 *
 * Mapping (basketball only):
 *   Gold   → Stripes
 *   Silver → Regional
 *   Bronze → (unchanged – report how many exist)
 *
 * Paths updated:
 *   programs/basketball/*        (directory)
 *   targetPrograms/basketball/*  (target pipeline)
 *
 * Usage:
 *   MIGRATE_EMAIL=you@example.com MIGRATE_PASSWORD=yourpassword \
 *     node scripts/migrate-basketball-tiers.js
 *
 * The email must be whitelisted in Firebase allowedEmailLookup.
 * Run locally where you have Firebase access.
 */

import { initializeApp } from 'firebase/app'
import { getDatabase, ref, get, update } from 'firebase/database'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'

const firebaseConfig = {
  apiKey: "AIzaSyA_PDWSGaGLKIsjrCSdP0T0A3TUJqGQcuc",
  authDomain: "adidas-select-map.firebaseapp.com",
  databaseURL: "https://adidas-select-map-default-rtdb.firebaseio.com",
  projectId: "adidas-select-map",
  storageBucket: "adidas-select-map.firebasestorage.app",
  messagingSenderId: "689658240398",
  appId: "1:689658240398:web:8965ca228ae357187a98df"
}

const TIER_MAP = {
  'Gold': 'Stripes',
  'Silver': 'Regional'
}

const app = initializeApp(firebaseConfig)
const db = getDatabase(app)
const auth = getAuth(app)

const email = process.env.MIGRATE_EMAIL
const password = process.env.MIGRATE_PASSWORD
if (!email || !password) {
  console.error('Set MIGRATE_EMAIL and MIGRATE_PASSWORD before running this script.')
  process.exit(1)
}

console.log(`Signing in as ${email}…`)
await signInWithEmailAndPassword(auth, email, password)
console.log('Signed in.\n')

async function migratePath(path, label) {
  const snap = await get(ref(db, path))
  if (!snap.exists()) {
    console.log(`  ${label}: no records found`)
    return {}
  }

  const data = snap.val()
  const counts = {}
  const updates = {}

  for (const [id, record] of Object.entries(data)) {
    const level = record.level
    if (!level) continue
    counts[level] = (counts[level] || 0) + 1
    if (TIER_MAP[level]) {
      updates[`${path}/${id}/level`] = TIER_MAP[level]
    }
  }

  console.log(`\n  ${label} — existing tier counts:`)
  for (const [tier, count] of Object.entries(counts)) {
    const dest = TIER_MAP[tier]
    console.log(`    ${tier}: ${count}${dest ? ` → ${dest}` : ' (unchanged)'}`)
  }

  if (Object.keys(updates).length === 0) {
    console.log('  No records to migrate.')
    return counts
  }

  await update(ref(db), updates)
  console.log(`  Migrated ${Object.keys(updates).length} record(s).`)
  return counts
}

console.log('Basketball tier migration\n')
const programCounts = await migratePath('programs/basketball', 'Programs (directory)')
const targetCounts = await migratePath('targetPrograms/basketball', 'Target programs (pipeline)')
console.log('\nDone.')
process.exit(0)
