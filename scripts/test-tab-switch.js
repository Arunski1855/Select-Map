/**
 * Regression test for the tab-switch zero-programs bug.
 *
 * Before the fix: subscribeToPrograms (effect 1) ran before the reset effect
 * (effect 2). When Firebase called back synchronously from cache, programs
 * were set by effect 1 and then immediately wiped by effect 2's setPrograms([]).
 *
 * After the fix: setPrograms([]) moved to the top of effect 1, so the clear
 * happens before the subscribe callback fires, and effect 2 no longer clears.
 *
 * This script simulates both orderings with the mock's synchronous callback
 * and verifies the fixed ordering produces non-zero counts.
 */

import { subscribeToPrograms } from '../src/test/firebase.mock.js'

let failures = 0

function assert(condition, msg) {
  if (!condition) {
    console.error('FAIL:', msg)
    failures++
  } else {
    console.log('PASS:', msg)
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function sportKey(tab) {
  return (tab === 'sterling' || tab === 'all-football') ? 'football' : tab
}

function applyFilter(tab, data) {
  if (tab === 'sterling') return data.filter(p => p.level === 'Gold')
  if (tab === 'football') return data.filter(p => p.level === 'Mahomes' || !p.level || p.level === '')
  return data
}

// ── Simulate the BUGGY ordering (effect 1 subscribe, then effect 2 wipes) ──

function simulateBuggy(tab) {
  let programs = ['sentinel'] // start non-empty to show the wipe
  const set = v => { programs = v }

  // Effect 1: subscribe (no pre-clear)
  subscribeToPrograms(sportKey(tab), data => set(applyFilter(tab, data)))

  // Effect 2: reset — wipes whatever effect 1 set
  set([])

  return programs
}

// ── Simulate the FIXED ordering (effect 1 clears then subscribes; effect 2 no wipe) ──

function simulateFixed(tab) {
  let programs = []
  const set = v => { programs = v }

  // Effect 1: clear THEN subscribe
  set([])
  subscribeToPrograms(sportKey(tab), data => set(applyFilter(tab, data)))

  // Effect 2: reset — no longer clears programs (removed from reset effect)

  return programs
}

// ── Tab-switch sequence ───────────────────────────────────────────────────────

const sequence = ['football', 'sterling', 'all-football', 'basketball', 'football']
const labels   = ['Mahomes',  'Sterling',  'All Football', 'Basketball', 'Mahomes (revisit)']

console.log('\n── Buggy ordering (should all show 0 on second visit) ──')
for (let i = 0; i < sequence.length; i++) {
  const result = simulateBuggy(sequence[i])
  console.log(`  ${labels[i]}: ${result.length} programs`)
}

console.log('\n── Fixed ordering (should all show > 0) ──')
for (let i = 0; i < sequence.length; i++) {
  const result = simulateFixed(sequence[i])
  console.log(`  ${labels[i]}: ${result.length} programs`)
  assert(result.length > 0, `${labels[i]} has programs after tab switch (got ${result.length})`)
}

// ── Specific count checks ─────────────────────────────────────────────────────

const mahomes     = simulateFixed('football')
const sterling    = simulateFixed('sterling')
const allFootball = simulateFixed('all-football')
const basketball  = simulateFixed('basketball')

assert(mahomes.length === 2,     `Mahomes: 2 programs (got ${mahomes.length})`)
assert(sterling.length === 1,    `Sterling: 1 program (got ${sterling.length})`)
assert(allFootball.length === 3, `All Football: 3 programs (got ${allFootball.length})`)
assert(basketball.length === 3,  `Basketball: 3 programs (got ${basketball.length})`)

// ── Result ────────────────────────────────────────────────────────────────────

console.log()
if (failures > 0) {
  console.error(`${failures} test(s) failed.`)
  process.exit(1)
} else {
  console.log(`All tests passed.`)
}
