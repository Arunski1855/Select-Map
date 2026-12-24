import React, { useState } from 'react'
import TargetDetailPanel from '../components/TargetDetailPanel'
import InboxDrawer from '../components/InboxDrawer'
import AddTargetForm from '../components/AddTargetForm'
import { getBasketballTierMigrationPreview, executeBasketballTierMigration } from '../firebase'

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
  const [migState, setMigState] = useState('idle')
  const [migRecords, setMigRecords] = useState([])
  const [migArchivedCount, setMigArchivedCount] = useState(0)
  const [migAssignments, setMigAssignments] = useState({})
  const [migDoneCount, setMigDoneCount] = useState(0)

  const addLog = (msg) => setLog(prev => [...prev.slice(-9), msg])

  const handleMigPreview = async () => {
    setMigState('loading')
    const { records, archivedExcluded } = await getBasketballTierMigrationPreview()
    const assignments = {}
    records.forEach(r => { assignments[`${r.fbPath}/${r.id}`] = r.suggestedTier })
    setMigRecords(records)
    setMigArchivedCount(archivedExcluded)
    setMigAssignments(assignments)
    setMigState('preview')
  }
  const handleMigConfirm = async () => {
    setMigState('confirming')
    const filtered = Object.fromEntries(Object.entries(migAssignments).filter(([, v]) => v))
    const count = await executeBasketballTierMigration(filtered)
    setMigDoneCount(count)
    setMigState('done')
    addLog(`Migration done: ${count} records updated`)
  }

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

      {/* Migration test panel */}
      <div id="migration-panel" style={{ padding: '12px 16px', borderTop: '1px solid #1a1a1a' }}>
        <div style={{ color: '#888', fontSize: '0.7rem', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>Basketball Tier Migration</div>
        {migState === 'idle' && (
          <button id="migration-preview-btn" onClick={handleMigPreview}
            style={{ background: 'none', border: '1px solid #fff', color: '#fff', padding: '6px 14px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Preview Changes
          </button>
        )}
        {migState === 'loading' && <span style={{ color: '#888', fontSize: '0.8rem' }}>Loading…</span>}
        {(migState === 'preview' || migState === 'confirming') && (
          <div id="migration-preview-result">
            <div id="migration-record-count" style={{ color: '#aaa', fontSize: '0.8rem', marginBottom: 4 }}>
              {migRecords.length} records · {migArchivedCount} archived excluded
            </div>
            {migRecords.map(r => {
              const key = `${r.fbPath}/${r.id}`
              return (
                <div key={key} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, fontSize: '0.78rem', color: '#ccc' }}>
                  <span style={{ flex: 1 }}>{r.name} ({r.kind})</span>
                  <span style={{ color: '#888', width: 60 }}>{r.currentTier || '—'}</span>
                  <select
                    className="migration-row-select"
                    value={migAssignments[key] ?? ''}
                    onChange={e => setMigAssignments(prev => ({ ...prev, [key]: e.target.value }))}
                    disabled={migState === 'confirming'}
                    style={{ background: '#111', color: '#fff', border: '1px solid #333', padding: '2px 4px', fontSize: '0.75rem', width: 90 }}
                  >
                    <option value="">— skip —</option>
                    <option value="Sel3ct">Sel3ct</option>
                    <option value="Stripes">Stripes</option>
                    <option value="Regional">Regional</option>
                  </select>
                </div>
              )
            })}
            <div id="migration-unmapped-section" style={{ color: '#666', fontSize: '0.75rem', marginBottom: 6 }}>
              Bronze/unset: {migRecords.filter(r => !r.suggestedTier).map(r => r.name).join(', ')}
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
              <button id="migration-confirm-btn" onClick={handleMigConfirm} disabled={migState === 'confirming'}
                style={{ background: 'none', border: '1px solid #E500A4', color: '#E500A4', padding: '6px 14px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                {migState === 'confirming' ? 'Updating…' : `Confirm (${Object.values(migAssignments).filter(Boolean).length})`}
              </button>
              <button id="migration-cancel-btn" onClick={() => { setMigState('idle'); setMigRecords([]); setMigAssignments({}) }}
                style={{ background: 'none', border: '1px solid #333', color: '#888', padding: '6px 14px', cursor: 'pointer', fontSize: '0.75rem' }}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {migState === 'done' && (
          <div id="migration-done-msg" style={{ color: '#4caf50', fontSize: '0.85rem' }}>
            ✓ Done — {migDoneCount} records updated
          </div>
        )}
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
