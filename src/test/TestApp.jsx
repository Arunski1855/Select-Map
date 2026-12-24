import React, { useState } from 'react'
import TargetDetailPanel from '../components/TargetDetailPanel'
import InboxDrawer from '../components/InboxDrawer'

const MOCK_TARGET = {
  id: 'target001',
  name: 'Riverside Academy',
  city: 'Riverside',
  state: 'CA',
  status: 'target',
  sport: 'basketball',
  tier: 'Sel3ct',
  headCoach: 'Coach Johnson',
  conference: 'West Coast Select',
}

const MOCK_USER = {
  email: 'dash@adidasselect.com',
  displayName: 'Dash',
  getIdToken: () => Promise.resolve('stub-token'),
}

const ALLOWED_USERS = [
  'dash@adidasselect.com',
  'sam@adidasselect.com',
  'jordan@adidasselect.com',
  'alex@adidasselect.com',
]

export default function TestApp() {
  const [inboxOpen, setInboxOpen] = useState(false)

  return (
    <div style={{ background: '#000', minHeight: '100vh', fontFamily: "'Arial Narrow', Arial, sans-serif" }}>
      {/* Minimal nav bar with bell */}
      <div style={{ background: '#0a0a0a', borderBottom: '1px solid #1a1a1a', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: '#fff', fontWeight: 700, fontStyle: 'italic', fontSize: '1.1rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>ADI SEL3CT MAP · Test Harness</span>
        <button
          id="inbox-bell"
          onClick={() => setInboxOpen(true)}
          style={{ background: 'none', border: '1px solid #333', color: '#fff', padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}
        >
          INBOX
        </button>
      </div>

      {/* TargetDetailPanel always open */}
      <TargetDetailPanel
        target={MOCK_TARGET}
        sport="basketball"
        isOpen={true}
        onClose={() => {}}
        isUserAllowed={true}
        user={MOCK_USER}
        onEdit={() => {}}
        onDelete={() => {}}
        onStatusChange={() => {}}
        allowedUsers={ALLOWED_USERS}
      />

      <InboxDrawer
        isOpen={inboxOpen}
        onClose={() => setInboxOpen(false)}
        user={MOCK_USER}
      />
    </div>
  )
}
