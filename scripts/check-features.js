#!/usr/bin/env node
/**
 * CI feature check: verifies that every tab id, key feature marker,
 * and required form section exists in the source.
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

// Read source files for feature markers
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

// Read AddTargetForm specifically for form-section checks
const addTargetSrc = readFileSync(resolve(root, 'src/components/AddTargetForm.jsx'), 'utf8')

// Read TargetDetailPanel for tab checks
const tdpSrc = (() => {
  try { return readFileSync(resolve(root, 'src/components/TargetDetailPanel.jsx'), 'utf8') } catch { return '' }
})()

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

// Each form section in AddTargetForm must have its activeSection block
const ADD_TARGET_FORM_SECTIONS = [
  'basic',
  'contact',
  'specs',
  'pipeline',
  'intel',
  'actions',
]

// Each tab in TargetDetailPanel must have its activeTab content block
const TARGET_DETAIL_TABS = [
  'info',
  'vitals',
  'intel',
  'actions',
  'activity',
]

// Contact section required fields
const CONTACT_SECTION_FIELDS = [
  'headCoach',
  'contactEmail',
  'contactPhone',
  'twitter',
  'instagram',
  'website',
]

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

for (const section of ADD_TARGET_FORM_SECTIONS) {
  const pattern = new RegExp(`activeSection\\s*===\\s*['"]${section}['"]`)
  if (!pattern.test(addTargetSrc)) {
    missing.push(`AddTargetForm section missing: "${section}" (no activeSection === '${section}' block)`)
  }
}

// Verify contact section fields are present when in the contact block
const contactBlock = addTargetSrc.match(/activeSection === ['"]contact['"][\s\S]*?(?=activeSection === ['"](?!contact)|\Z)/)
if (contactBlock) {
  for (const field of CONTACT_SECTION_FIELDS) {
    if (!contactBlock[0].includes(`name="${field}"`)) {
      missing.push(`AddTargetForm contact section missing field: "${field}"`)
    }
  }
} else {
  missing.push('AddTargetForm contact section not found at all')
}

for (const tab of TARGET_DETAIL_TABS) {
  const pattern = new RegExp(`activeTab\\s*===\\s*['"]${tab}['"]`)
  if (!pattern.test(tdpSrc)) {
    missing.push(`TargetDetailPanel tab missing: "${tab}" (no activeTab === '${tab}' block)`)
  }
}

if (missing.length > 0) {
  console.error('❌ Feature check FAILED — the following are missing:\n')
  missing.forEach(m => console.error('  •', m))
  console.error('\nEdit src/feature-manifest.js deliberately if this is intentional.')
  process.exit(1)
} else {
  const sectCount = ADD_TARGET_FORM_SECTIONS.length
  const tdpCount = TARGET_DETAIL_TABS.length
  console.log(`✅ Feature check passed — ${REQUIRED_TABS.length} tabs, ${Object.keys(FEATURE_MARKERS).length} features, ${sectCount} form sections, ${tdpCount} detail panel tabs verified.`)
}
