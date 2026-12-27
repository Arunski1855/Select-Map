/**
 * Feature manifest — the canonical list of tabs and key features.
 * Edit this file intentionally when adding or removing a feature.
 * The CI check (scripts/check-features.js) fails if anything here
 * is missing from the built source.
 */

export const REQUIRED_TABS = [
  { id: 'basketball', name: 'Select Basketball' },
  { id: 'football',   name: 'Select Football (Mahomes)' },
  { id: 'sterling',   name: 'Select Football (Sterling)' },
  { id: 'all-football', name: 'Select Football (All)' },
  { id: '3ssb',       name: '3 Stripe Summer Basketball' },
  { id: 'events',     name: 'Select Events' },
  { id: 'targets',    name: 'Target Programs' },
]

export const REQUIRED_FEATURES = [
  'action_items',      // ActionsTab component
  'tagging',           // addUserNotification / send-notification
  'inbox',             // InboxDrawer component
  'phone_alerts',      // PushAlertSetup / send-push
  'add_program_form',  // AddProgramForm component
  'add_target_form',   // AddTargetForm component
  'export_targets_csv', // exportTargetsCSV
  'export_renewals_csv', // exportRenewalsCSV
]
