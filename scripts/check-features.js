#!/usr/bin/env node
/**
 * CI feature check: verifies that every tab id and key feature marker
 * from src/feature-manifest.js exists in the built constants and source.
 *
 * Run: node scripts/check-features.js
 * Exits 1 (and prints what's missing) if any required item is absent.
 */
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dir, '..')

// Read constants/index.js to find TABS array entries
const constantsSrc = readFileSync(resolve(root, 'src/constants/index.js'), 'utf8')

// Parse tab IDs from TABS array
const tabMatches = [...constantsSrc.matchAll(/id:\s*['"]([^'"]+)['"]/g)]
const tabIds = new Set(tabMatches.map(m => m[1]))

// Read all source files for feature markers
const files = [
  'src/App.jsx',
  'src/components/ActionsTab.jsx',
  'src/components/InboxDrawer.jsx',
  'src/components/AddProgramForm.jsx',
  'src/components/AddTargetForm.jsx',
  'src/components/PushAlertSetup.jsx',
  'src/utils/acquisitionsExport.js',
]
const allSrc = files.map(f => {
  try { return readFileSync(resolve(root, f), 'utf8') } catch { return '' }
}).join('\n')

const REQUIRED_TABS = [
  'basketball',
  'football',
  'sterling',
  'all-football',
  '3ssb',
  'events',
  'targets',
]

const FEATURE_MARKERS = {
  'action_items':       /ActionsTab|addTargetActionItem/,
  'tagging':            /addUserNotification|send-notification/,
  'inbox':              /InboxDrawer/,
  'phone_alerts':       /PushAlertSetup|send-push/,
  'add_program_form':   /AddProgramForm/,
  'add_target_form':    /AddTargetForm/,
  'export_targets_csv': /exportTargetsCSV/,
  'export_renewals_csv': /exportRenewalsCSV/,
}

let missing = []

for (const id of REQUIRED_TABS) {
  if (!tabIds.has(id)) {
    missing.push(`Tab missing from TABS array: "${id}"`)
  }
}

for (const [feature, pattern] of Object.entries(FEATURE_MARKERS)) {
  if (!pattern.test(allSrc)) {
    missing.push(`Feature marker not found in source: "${feature}"`)
  }
}

if (missing.length > 0) {
  console.error('❌ Feature check FAILED — the following are missing:\n')
  missing.forEach(m => console.error('  •', m))
  console.error('\nEdit src/feature-manifest.js deliberately if this is intentional.')
  process.exit(1)
} else {
  console.log(`✅ Feature check passed — ${REQUIRED_TABS.length} tabs, ${Object.keys(FEATURE_MARKERS).length} features verified.`)
}
