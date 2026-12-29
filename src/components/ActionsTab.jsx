import React, { useState, useEffect, useMemo, useRef } from 'react'
import { upload } from '@vercel/blob/client'
import {
  addTargetActionItem,
  subscribeToTargetActionItems,
  deleteTargetActionItem,
  updateTargetActionItemStatus,
  addProgramActionItem,
  subscribeToProgramActionItems,
  deleteProgramActionItem,
  updateProgramActionItemStatus,
  updateTargetActionItem,
  addUserNotification,
} from '../firebase'

const ALLOWED_ATTACHMENT_TYPES = [
  'application/pdf',
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]

function validateAttachmentFile(file) {
  if (file.size > 10 * 1024 * 1024) return 'File must be under 10 MB'
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) return 'Only PDF, images, Word and Excel files are allowed'
  return null
}

/**
 * Shared Actions tab used in TargetDetailPanel, AddTargetForm, and DetailPanel.
 *
 * Props:
 *   targetId        – Firebase id of the target; null when target not yet saved
 *   programId       – Firebase id of the program (mutually exclusive with targetId)
 *   sport           – 'basketball' | 'football' | '3ssb'
 *   targetName      – display name (target or program)
 *   user            – Firebase Auth user object
 *   allowedUsers    – string[] of allowed email addresses
 *   isUserAllowed   – boolean
 *   pendingItems    – controlled pending buffer from parent (add mode only)
 *   onPendingChange – callback(newItems[]) called when pending buffer changes
 */
function ActionsTab({ targetId, programId, sport, targetName, user, allowedUsers, isUserAllowed, pendingItems = [], onPendingChange, scrollToItemId }) {
  const isProg = !!programId
  const entityId = programId || targetId
  // allowedUsers from Firebase is { key, email, tabs }[]; normalise to string[]
  const allowedEmails = useMemo(
    () => (allowedUsers || []).map(u => (typeof u === 'string' ? u : u?.email)).filter(Boolean),
    [allowedUsers]
  )
  const [actionItems, setActionItems] = useState([])
  const [subscribeError, setSubscribeError] = useState(null)
  const itemRefs = useRef({})
  const [newActionText, setNewActionText] = useState('')
  const [newActionDue, setNewActionDue] = useState('')
  const [taggedUsers, setTaggedUsers] = useState([])
  const [tagInput, setTagInput] = useState('')
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false)
  const [attachmentFiles, setAttachmentFiles] = useState([]) // File[] for current form
  const [attachmentError, setAttachmentError] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [showActionForm, setShowActionForm] = useState(false)
  const [actionError, setActionError] = useState(null)
  const [notifWarning, setNotifWarning] = useState(null)
  const fileInputRef = useRef(null)

  // Subscribe to Firebase when editing an existing target or program
  useEffect(() => {
    if (!entityId || !sport) return
    setSubscribeError(null)
    const unsub = isProg
      ? subscribeToProgramActionItems(sport, programId, setActionItems, () => {
          setSubscribeError('Unable to load action items. Check your access or connection.')
        })
      : subscribeToTargetActionItems(sport, targetId, setActionItems, () => {
          setSubscribeError('Unable to load action items. Check your access or connection.')
        })
    return () => unsub()
  }, [entityId, sport]) // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll to a specific action item when navigating from inbox
  useEffect(() => {
    if (!scrollToItemId || actionItems.length === 0) return
    const el = itemRefs.current[scrollToItemId]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [scrollToItemId, actionItems])

  const tagSuggestions = useMemo(() => {
    if (!tagInput.trim()) return []
    const q = tagInput.toLowerCase()
    return allowedEmails.filter(email =>
      email.toLowerCase().includes(q) && !taggedUsers.includes(email)
    ).slice(0, 5)
  }, [tagInput, allowedEmails, taggedUsers])

  const resetForm = () => {
    setShowActionForm(false)
    setNewActionText('')
    setNewActionDue('')
    setTaggedUsers([])
    setTagInput('')
    setAttachmentFiles([])
    setAttachmentError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || [])
    const errors = []
    const valid = []
    for (const f of files) {
      const err = validateAttachmentFile(f)
      if (err) errors.push(`${f.name}: ${err}`)
      else if (!attachmentFiles.some(a => a.name === f.name && a.size === f.size)) valid.push(f)
    }
    if (errors.length) setAttachmentError(errors.join(' · '))
    else setAttachmentError(null)
    if (valid.length) setAttachmentFiles(prev => [...prev, ...valid])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const removeAttachmentFile = (file) => {
    setAttachmentFiles(prev => prev.filter(f => f !== file))
  }

  const sendNotificationsForItem = async (itemId, savedEntityId, text, savedTargetName, dueDate, hasAttachment) => {
    let failed = 0
    const token = await user.getIdToken().catch(() => null)
    for (const email of taggedUsers) {
      addUserNotification(email, {
        type: 'action_item',
        message: `${user.email} tagged you on an action item for ${savedTargetName}: "${text}"`,
        ...(isProg ? { programId: savedEntityId } : { targetId: savedEntityId }),
        actionItemId: itemId,
        sport,
        targetName: savedTargetName,
        fromUser: user.email,
        hasAttachment: !!hasAttachment,
        timestamp: Date.now()
      }).catch(() => { failed++ })
      if (token) {
        fetch('/api/send-notification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            toEmail: email,
            fromUser: user.email,
            actionText: text,
            targetName: savedTargetName,
            dueDate: dueDate || null,
            sport,
            hasAttachment: !!hasAttachment
          })
        }).then(r => { if (!r.ok) failed++ }).catch(() => { failed++ })
        // Push notification (best-effort, doesn't count toward failed)
        fetch('/api/send-push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({
            toEmail: email,
            fromUser: user.email,
            actionText: text,
            targetName: savedTargetName,
            sport
          })
        }).catch(() => {})
      } else {
        failed++
      }
    }
    await new Promise(r => setTimeout(r, 1200))
    if (failed > 0) setNotifWarning(`Action saved. ${failed} notification${failed > 1 ? 's' : ''} may not have been sent.`)
  }

  const handleAdd = async () => {
    if (!newActionText.trim() || !user) return
    setActionLoading(true)
    setActionError(null)
    const text = newActionText.trim()
    const due = newActionDue
    const files = [...attachmentFiles]
    try {
      if (entityId) {
        // Edit/program mode: write directly to Firebase
        const addFn = isProg ? addProgramActionItem : addTargetActionItem
        const itemId = await addFn(sport, entityId, {
          text,
          author: user.email,
          taggedUsers,
          dueDate: due || null,
          done: false,
          timestamp: Date.now(),
          targetName
        })
        // Upload attachments and patch the item (targets only)
        let attachments = []
        if (!isProg && files.length > 0) {
          attachments = await uploadAttachmentsForItem(sport, entityId, itemId, files)
          if (attachments.length > 0) {
            await updateTargetActionItem(sport, entityId, itemId, { attachments })
          } else {
            setNotifWarning('Action saved. File attachment failed — Blob storage may not be configured.')
          }
        }
        resetForm()
        if (taggedUsers.length > 0) {
          sendNotificationsForItem(itemId, entityId, text, targetName, due, attachments.length > 0)
        }
      } else {
        // Add mode: buffer in parent state; store File objects for later upload
        const pending = {
          text,
          author: user.email,
          taggedUsers: [...taggedUsers],
          dueDate: due || null,
          done: false,
          timestamp: Date.now(),
          pendingAttachmentFiles: files
        }
        if (onPendingChange) onPendingChange([...pendingItems, pending])
        resetForm()
      }
    } catch (err) {
      console.error('Action save failed:', err)
      setActionError('Failed to save action item. Check your connection and try again.')
    }
    setActionLoading(false)
  }

  const uploadAttachmentsForItem = async (_aSport, _aTargetId, _itemId, files) => {
    const idToken = await user.getIdToken().catch(() => null)
    if (!idToken) return []
    const results = []
    for (const file of files) {
      try {
        const blob = await upload(file.name, file, {
          access: 'private',
          handleUploadUrl: '/api/upload-attachment',
          clientPayload: idToken,
        })
        results.push({ name: file.name, size: file.size, type: file.type, pathname: blob.pathname })
      } catch (err) {
        console.error('Attachment upload failed:', file.name, err)
        if (err?.message?.includes('storage not configured') || err?.message?.includes('503')) {
          return [] // signal caller to show config error
        }
      }
    }
    return results
  }

  const openAttachment = async (att) => {
    try {
      const idToken = await user.getIdToken()
      const res = await fetch(`/api/get-attachment?pathname=${encodeURIComponent(att.pathname)}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      })
      if (!res.ok) throw new Error(await res.text())
      const blob = await res.blob()
      const objUrl = URL.createObjectURL(blob)
      window.open(objUrl, '_blank')
      setTimeout(() => URL.revokeObjectURL(objUrl), 60000)
    } catch (err) {
      console.error('Open attachment failed:', err)
      alert('Could not open file. Please try again.')
    }
  }

  const handleRemoveAttachment = async (item, att) => {
    if (!targetId) return
    if (!window.confirm(`Remove "${att.name}"?`)) return
    try {
      if (att.pathname) {
        const idToken = await user.getIdToken().catch(() => null)
        if (idToken) {
          await fetch('/api/delete-attachment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({ pathname: att.pathname }),
          })
        }
      }
      const updated = (item.attachments || []).filter(a => a.pathname !== att.pathname)
      await updateTargetActionItem(sport, targetId, item.id, { attachments: updated })
    } catch (err) {
      console.error('Remove attachment failed:', err)
    }
  }

  const handleToggleDone = async (item) => {
    if (!entityId) return // pending items can't be toggled yet
    const updateFn = isProg ? updateProgramActionItemStatus : updateTargetActionItemStatus
    try { await updateFn(sport, entityId, item.id, !item.done) }
    catch (err) { console.error(err) }
  }

  const handleDelete = async (item) => {
    if (entityId) {
      if (!window.confirm('Delete this action item?')) return
      try {
        // Delete any attachments first (targets only, via Vercel Blob API)
        if (!isProg) {
          const idToken = await user.getIdToken().catch(() => null)
          for (const att of (item.attachments || [])) {
            if (att.pathname && idToken) {
              fetch('/api/delete-attachment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
                body: JSON.stringify({ pathname: att.pathname }),
              }).catch(() => {})
            }
          }
        }
        const deleteFn = isProg ? deleteProgramActionItem : deleteTargetActionItem
        await deleteFn(sport, entityId, item.id)
      }
      catch (err) { console.error(err) }
    } else {
      if (onPendingChange) onPendingChange(pendingItems.filter(p => p !== item))
    }
  }

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault()
      const match = allowedEmails.find(email =>
        email.toLowerCase() === tagInput.toLowerCase().trim()
      )
      if (match && !taggedUsers.includes(match)) {
        setTaggedUsers(prev => [...prev, match])
        setTagInput('')
        setTagDropdownOpen(false)
      }
    } else if (e.key === 'Backspace' && !tagInput && taggedUsers.length > 0) {
      setTaggedUsers(prev => prev.slice(0, -1))
    }
  }

  const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // Combine Firebase items (edit/program mode) or pending items from parent (add mode)
  const displayItems = entityId ? actionItems : pendingItems

  return (
    <div className="tdp-tab-pane">
      {!entityId && (
        <div className="actions-new-target-notice">
          <span>Actions below will be saved when you save the target.</span>
        </div>
      )}

      {isUserAllowed && (
        <>
          {!showActionForm ? (
            <div className="tdp-actions-bar">
              <span className="tdp-actions-bar-label">Action Items</span>
              <button type="button" className="tdp-action-add-btn" onClick={() => setShowActionForm(true)}>+ New Action</button>
            </div>
          ) : (
            <div className="tdp-action-form">
              <div className="tdp-action-form-banner">
                <div className="tdp-action-form-banner-hed">New Action — {targetName || 'New Target'}</div>
              </div>
              <div className="tdp-action-form-fields">
                <div>
                  <label className="tdp-action-form-label">What needs to happen?</label>
                  <textarea
                    className="tdp-action-textarea"
                    value={newActionText}
                    onChange={(e) => setNewActionText(e.target.value)}
                    placeholder="Describe the action item..."
                    rows={3}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '4px' }}>
                    <label className="tdp-action-form-label" style={{ margin: 0 }}>Tag Colleagues</label>
                    {user?.email && !taggedUsers.includes(user.email.toLowerCase()) && (
                      <button
                        type="button"
                        className="tdp-tag-me-btn"
                        onClick={() => setTaggedUsers(prev => [...prev, user.email.toLowerCase()])}
                      >+ Tag me</button>
                    )}
                  </div>
                  <div className="tdp-tag-field" style={{ position: 'relative' }}>
                    <div className="tdp-tag-chips">
                      {taggedUsers.map(email => (
                        <span key={email} className="tdp-tag-chip">
                          <span className="tdp-tag-chip-av">{email[0].toUpperCase()}</span>
                          <span className="tdp-tag-chip-name">{email.split('@')[0]}</span>
                          <button
                            type="button"
                            className="tdp-tag-chip-remove"
                            onClick={() => setTaggedUsers(prev => prev.filter(e => e !== email))}
                          >&times;</button>
                        </span>
                      ))}
                      <input
                        className="tdp-tag-input"
                        type="text"
                        value={tagInput}
                        onChange={(e) => { setTagInput(e.target.value); setTagDropdownOpen(true) }}
                        onKeyDown={handleTagKeyDown}
                        onBlur={() => setTimeout(() => setTagDropdownOpen(false), 150)}
                        placeholder={taggedUsers.length === 0 ? 'Type to search colleagues...' : ''}
                      />
                    </div>
                    {tagDropdownOpen && tagSuggestions.length > 0 && (
                      <div className="tdp-tag-dropdown">
                        {tagSuggestions.map(email => (
                          <button
                            key={email}
                            type="button"
                            className="tdp-tag-dropdown-item"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setTaggedUsers(prev => [...prev, email])
                              setTagInput('')
                              setTagDropdownOpen(false)
                            }}
                          >
                            {email}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className="tdp-action-form-label">Due Date</label>
                  <input
                    type="date"
                    className="tdp-action-due-input"
                    value={newActionDue}
                    onChange={(e) => setNewActionDue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
                  />
                </div>

                {/* Attachments */}
                <div>
                  <label className="tdp-action-form-label">Attachments</label>
                  <div className="tdp-attach-row">
                    <button
                      type="button"
                      className="tdp-attach-btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <span className="tdp-attach-icon">📎</span> Attach File
                    </button>
                    <span className="tdp-attach-hint">PDF, image, Word or Excel · 10 MB max</span>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                  {attachmentError && (
                    <div className="tdp-attach-error">{attachmentError}</div>
                  )}
                  {attachmentFiles.length > 0 && (
                    <div className="tdp-attach-chips">
                      {attachmentFiles.map((f, i) => (
                        <span key={i} className="tdp-attach-chip">
                          <span className="tdp-attach-chip-name">{f.name}</span>
                          <span className="tdp-attach-chip-size">{formatBytes(f.size)}</span>
                          <button
                            type="button"
                            className="tdp-tag-chip-remove"
                            onClick={() => removeAttachmentFile(f)}
                          >&times;</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="tdp-action-form-footer">
                  <button type="button" className="tdp-action-cancel-btn" onClick={resetForm}>Cancel</button>
                  <button
                    type="button"
                    className="tdp-note-add-btn"
                    onClick={handleAdd}
                    disabled={actionLoading || !newActionText.trim()}
                    style={{ margin: 0, width: 'auto', padding: '7px 16px' }}
                  >
                    {actionLoading ? 'Saving...' : entityId ? 'Save + Notify →' : 'Add →'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {subscribeError && (
        <div className="tdp-action-error" role="alert">
          <span>{subscribeError}</span>
        </div>
      )}
      {actionError && (
        <div className="tdp-action-error" role="alert">
          <span>{actionError}</span>
          <button type="button" className="tdp-action-error-dismiss" onClick={() => setActionError(null)}>✕</button>
        </div>
      )}
      {notifWarning && (
        <div className="tdp-action-warning" role="status">
          <span>{notifWarning}</span>
          <button type="button" className="tdp-action-error-dismiss" onClick={() => setNotifWarning(null)}>✕</button>
        </div>
      )}

      <div className="tdp-action-thread">
        {displayItems.length === 0 ? (
          <p className="tdp-empty">No action items yet.</p>
        ) : (
          displayItems.map((item, idx) => {
            const key = item.id || idx
            const isDue = item.dueDate && !item.done
            const isLate = isDue && new Date(item.dueDate + 'T00:00:00') < new Date()
            const savedAttachments = item.attachments || []
            const pendingFiles = item.pendingAttachmentFiles || []
            return (
              <div key={key} ref={el => { if (item.id) itemRefs.current[item.id] = el }} className={`tdp-action-item ${item.done ? 'done' : 'open'}${item.id === scrollToItemId ? ' highlighted' : ''}`}>
                <div className="tdp-thread-spine">
                  <div className="tdp-spine-dot" />
                  <div className="tdp-spine-line" />
                </div>
                <div className="tdp-action-body">
                  <div className="tdp-action-item-top">
                    {isUserAllowed && entityId && (
                      <button
                        type="button"
                        className={`tdp-action-check ${item.done ? 'checked' : ''}`}
                        onClick={() => handleToggleDone(item)}
                        aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {item.done ? '✓' : ''}
                      </button>
                    )}
                    <p className="tdp-action-text">{item.text}</p>
                    {isUserAllowed && (
                      <button type="button" className="tdp-note-delete" onClick={() => handleDelete(item)}>&times;</button>
                    )}
                  </div>
                  <div className="tdp-action-meta">
                    {(item.taggedUsers || []).map(email => (
                      <span key={email} className={`tdp-action-chip ${item.done ? 'done' : ''}`}>
                        <span className="tdp-action-chip-av">{email[0].toUpperCase()}</span>
                        <span className="tdp-action-chip-name">{email.split('@')[0]}</span>
                      </span>
                    ))}
                    {item.done && item.completedAt ? (
                      <span className="tdp-done-tag">Done · {new Date(item.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}</span>
                    ) : item.dueDate ? (
                      <span className={`tdp-due-tag${isLate ? ' late' : ''}`}>
                        {new Date(item.dueDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()}{isLate ? ' · OVERDUE' : ''}
                      </span>
                    ) : null}
                    {item.author && (
                      <span className="tdp-action-ts">
                        {item.author.split('@')[0]} · {item.timestamp && new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                  </div>
                  {/* Saved attachments (edit mode) */}
                  {savedAttachments.length > 0 && (
                    <div className="tdp-attach-chips tdp-attach-chips--saved">
                      {savedAttachments.map((att, i) => (
                        <span key={i} className="tdp-attach-chip tdp-attach-chip--saved">
                          <span className="tdp-attach-chip-icon">📎</span>
                          <button
                            type="button"
                            className="tdp-attach-chip-link"
                            onClick={() => openAttachment(att)}
                          >{att.name}</button>
                          <span className="tdp-attach-chip-size">{formatBytes(att.size)}</span>
                          {isUserAllowed && (
                            <button
                              type="button"
                              className="tdp-tag-chip-remove"
                              onClick={() => handleRemoveAttachment(item, att)}
                              aria-label={`Remove ${att.name}`}
                            >&times;</button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                  {/* Pending files (add mode, not yet uploaded) */}
                  {pendingFiles.length > 0 && (
                    <div className="tdp-attach-chips tdp-attach-chips--pending">
                      {pendingFiles.map((f, i) => (
                        <span key={i} className="tdp-attach-chip tdp-attach-chip--pending">
                          <span className="tdp-attach-chip-icon">📎</span>
                          <span className="tdp-attach-chip-name">{f.name}</span>
                          <span className="tdp-attach-chip-size">{formatBytes(f.size)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default ActionsTab
