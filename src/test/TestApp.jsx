import React, { useState } from 'react'
import TargetDetailPanel from '../components/TargetDetailPanel'
import InboxDrawer from '../components/InboxDrawer'
import AddTargetForm from '../components/AddTargetForm'

const MOCK_TARGET = {
  id: 'target001',
  name: 'Riverside Academy',
  city: 'Riverside',
  state: 'CA',
  status: 'target',
  sport: 'basketball',
  level: 'Sel3ct',
  allSchoolLead: true,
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
  const [editFormOpen, setEditFormOpen] = useState(false)
  const [addFormOpen, setAddFormOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(true)
  const [log, setLog] = useState([])

  const addLog = (msg) => setLog(prev => [...prev.slice(-9), msg])

  return (
    <div style={{ background: '#111', minHeight: '100vh', fontFamily: "'Arial Narrow', Arial, sans-serif" }}>
      {/* Nav */}
      <div style={{ background: '#0a0a0a', borderBottom: '1px solid #1a1a1a', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ color: '#fff', fontWeight: 700, fontStyle: 'italic', fontSize: '1.1rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>ADI SEL3CT MAP · Test Harness</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button id="open-panel-btn" onClick={() => setPanelOpen(true)}
            style={{ background: 'none', border: '1px solid #333', color: '#fff', padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Detail Panel
          </button>
          <button id="open-edit-btn" onClick={() => setEditFormOpen(true)}
            style={{ background: 'none', border: '1px solid #333', color: '#fff', padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Edit Form
          </button>
          <button id="open-add-btn" onClick={() => setAddFormOpen(true)}
            style={{ background: 'none', border: '1px solid #E500A4', color: '#E500A4', padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Add Target
          </button>
          <button id="inbox-bell" onClick={() => setInboxOpen(true)}
            style={{ background: 'none', border: '1px solid #333', color: '#fff', padding: '6px 14px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            INBOX
          </button>
        </div>
      </div>

      {/* Event log */}
      <div style={{ padding: '12px 16px', fontSize: '0.75rem', color: '#E500A4', fontFamily: 'monospace', minHeight: 80 }}>
        {log.length === 0 ? <span style={{ color: '#444' }}>Event log — interactions appear here</span> : log.map((m, i) => <div key={i}>{m}</div>)}
      </div>

      {/* Detail panel (slide-in) */}
      <TargetDetailPanel
        target={MOCK_TARGET}
        sport="basketball"
        isOpen={panelOpen}
        onClose={() => { setPanelOpen(false); addLog('Panel closed') }}
        isUserAllowed={true}
        user={MOCK_USER}
        onEdit={(t) => { addLog(`Edit clicked for ${t.name}`); setEditFormOpen(true) }}
        onDelete={() => addLog('Delete clicked')}
        onStatusChange={(id, s) => addLog(`Status → ${s}`)}
        allowedUsers={ALLOWED_USERS}
      />

      {/* Edit form */}
      <AddTargetForm
        isOpen={editFormOpen}
        onClose={() => setEditFormOpen(false)}
        onAdd={async (data) => { addLog(`Add: ${data.name}`); return 'new-test-id' }}
        onEdit={async (data) => { addLog(`Saved edit: ${data.name}`) }}
        sport="basketball"
        editTarget={MOCK_TARGET}
        user={MOCK_USER}
        allowedUsers={ALLOWED_USERS}
        isUserAllowed={true}
      />

      {/* Add form (new target) */}
      <AddTargetForm
        isOpen={addFormOpen}
        onClose={() => setAddFormOpen(false)}
        onAdd={async (data) => { addLog(`New target saved: ${data.name}`); setAddFormOpen(false); return 'new-test-id' }}
        onEdit={async () => {}}
        sport="basketball"
        editTarget={null}
        user={MOCK_USER}
        allowedUsers={ALLOWED_USERS}
        isUserAllowed={true}
      />

      <InboxDrawer
        isOpen={inboxOpen}
        onClose={() => setInboxOpen(false)}
        user={MOCK_USER}
      />
    </div>
  )
}
