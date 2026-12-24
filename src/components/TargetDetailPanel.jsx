import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import {
  addTargetNote,
  subscribeToTargetNotes,
  deleteTargetNote,
  addTargetRankingMetric,
  subscribeToTargetRankingMetrics,
  deleteTargetRankingMetric,
  addTargetActionItem,
  subscribeToTargetActionItems,
  deleteTargetActionItem,
  updateTargetActionItemStatus,
  addUserNotification
} from '../firebase'
import './TargetDetailPanel.css'
import { REGIONS, PIPELINE_STATUSES, PRIORITIES } from '../constants'

function formatPhone(phone) {
  const digits = (phone || '').replace(/\D/g, '')
  if (digits.length === 10) return `${digits.slice(0,3)}-${digits.slice(3,6)}-${digits.slice(6)}`
  if (digits.length === 11 && digits[0] === '1') return `${digits.slice(1,4)}-${digits.slice(4,7)}-${digits.slice(7)}`
  return phone
}

function TargetDetailPanel({ target, sport, isOpen, onClose, isUserAllowed, user, onEdit, onDelete, onStatusChange, allowedUsers }) {
  const [activeTab, setActiveTab] = useState('info')
  const [notes, setNotes] = useState([])
  const [newNote, setNewNote] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [rankingMetrics, setRankingMetrics] = useState([])
  const [newRanking, setNewRanking] = useState('')
  const [rankingLoading, setRankingLoading] = useState(false)
  const [actionItems, setActionItems] = useState([])
  const [newActionText, setNewActionText] = useState('')
  const [newActionDue, setNewActionDue] = useState('')
  const [taggedUsers, setTaggedUsers] = useState([])
  const [tagInput, setTagInput] = useState('')
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [showActionForm, setShowActionForm] = useState(false)
  const [sheetHeight, setSheetHeight] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const dragStartY = useRef(0)
  const dragStartHeight = useRef(0)
  const panelRef = useRef(null)

  useEffect(() => {
    if (!target?.id || !sport) return
    const unsub = subscribeToTargetNotes(sport, target.id, setNotes)
    return () => unsub()
  }, [target?.id, sport])

  useEffect(() => {
    if (!target?.id || !sport) return
    const unsub = subscribeToTargetRankingMetrics(sport, target.id, setRankingMetrics)
    return () => unsub()
  }, [target?.id, sport])

  useEffect(() => {
    if (!target?.id || !sport) return
    const unsub = subscribeToTargetActionItems(sport, target.id, setActionItems)
    return () => unsub()
  }, [target?.id, sport])

  useEffect(() => {
    setActiveTab('info')
    setSheetHeight(null)
    setNotes([])
    setNewNote('')
    setRankingMetrics([])
    setNewRanking('')
    setActionItems([])
    setNewActionText('')
    setNewActionDue('')
    setTaggedUsers([])
    setTagInput('')
    setShowActionForm(false)
  }, [target?.id])

  useEffect(() => {
    if (!isOpen) setSheetHeight(null)
  }, [isOpen])

  const handleDragStart = useCallback((e) => {
    if (window.innerWidth > 768) return
    const touch = e.touches?.[0] || e
    dragStartY.current = touch.clientY
    dragStartHeight.current = panelRef.current?.offsetHeight || window.innerHeight * 0.45
    setIsDragging(true)
  }, [])

  const handleDragMove = useCallback((e) => {
    if (!isDragging) return
    const touch = e.touches?.[0] || e
    const deltaY = dragStartY.current - touch.clientY
    const newHeight = Math.min(Math.max(dragStartHeight.current + deltaY, 120), window.innerHeight * 0.9)
    setSheetHeight(newHeight)
  }, [isDragging])

  const handleDragEnd = useCallback(() => setIsDragging(false), [])

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleDragMove)
      document.addEventListener('mouseup', handleDragEnd)
      document.addEventListener('touchmove', handleDragMove)
      document.addEventListener('touchend', handleDragEnd)
    }
    return () => {
      document.removeEventListener('mousemove', handleDragMove)
      document.removeEventListener('mouseup', handleDragEnd)
      document.removeEventListener('touchmove', handleDragMove)
      document.removeEventListener('touchend', handleDragEnd)
    }
  }, [isDragging, handleDragMove, handleDragEnd])

  const handleAddNote = async () => {
    if (!newNote.trim() || !target?.id || !user) return
    setNoteLoading(true)
    try {
      await addTargetNote(sport, target.id, { text: newNote.trim(), author: user.email, timestamp: Date.now() })
      setNewNote('')
    } catch (err) { console.error(err) }
    setNoteLoading(false)
  }

  const handleDeleteNote = async (noteId) => {
    if (!target?.id || !window.confirm('Delete this note?')) return
    try { await deleteTargetNote(sport, target.id, noteId) } catch (err) { console.error(err) }
  }

  const handleAddRanking = async () => {
    if (!newRanking.trim() || !target?.id || !user) return
    setRankingLoading(true)
    try {
      await addTargetRankingMetric(sport, target.id, {
        ranking: newRanking.trim(),
        date: new Date().toISOString().split('T')[0],
        addedBy: user.email,
        timestamp: Date.now()
      })
      setNewRanking('')
    } catch (err) { console.error(err) }
    setRankingLoading(false)
  }

  const handleDeleteRanking = async (metricId) => {
    if (!target?.id || !window.confirm('Delete this ranking entry?')) return
    try { await deleteTargetRankingMetric(sport, target.id, metricId) } catch (err) { console.error(err) }
  }

  const rankingHistory = useMemo(
    () => [...rankingMetrics].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [rankingMetrics]
  )
  const latestRanking = rankingHistory.length > 0 ? rankingHistory[0].ranking : target?.ranking

  const tagSuggestions = useMemo(() => {
    if (!tagInput.trim()) return []
    const q = tagInput.toLowerCase()
    return (allowedUsers || []).filter(email =>
      email.toLowerCase().includes(q) && email !== user?.email && !taggedUsers.includes(email)
    ).slice(0, 5)
  }, [tagInput, allowedUsers, user?.email, taggedUsers])

  const handleAddActionItem = async () => {
    if (!newActionText.trim() || !target?.id || !user) return
    setActionLoading(true)
    try {
      const itemId = await addTargetActionItem(sport, target.id, {
        text: newActionText.trim(),
        author: user.email,
        taggedUsers,
        dueDate: newActionDue || null,
        done: false,
        timestamp: Date.now(),
        targetName: target.name
      })
      // Send in-app + email notifications to tagged users
      for (const email of taggedUsers) {
        await addUserNotification(email, {
          type: 'action_item',
          message: `${user.email} tagged you on an action item for ${target.name}: "${newActionText.trim()}"`,
          targetId: target.id,
          actionItemId: itemId,
          sport,
          targetName: target.name,
          fromUser: user.email,
          timestamp: Date.now()
        })
        // Fire email non-blocking — failure does not prevent action item save
        user.getIdToken().then(token =>
          fetch('/api/send-notification', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              toEmail: email,
              fromUser: user.email,
              actionText: newActionText.trim(),
              targetName: target.name,
              dueDate: newActionDue || null,
              sport
            })
          })
        ).catch(() => {/* email optional — ignore silently */})
      }
      setNewActionText('')
      setNewActionDue('')
      setTaggedUsers([])
      setTagInput('')
      setShowActionForm(false)
    } catch (err) { console.error(err) }
    setActionLoading(false)
  }

  const handleToggleActionDone = async (item) => {
    if (!target?.id) return
    try { await updateTargetActionItemStatus(sport, target.id, item.id, !item.done) }
    catch (err) { console.error(err) }
  }

  const handleDeleteActionItem = async (itemId) => {
    if (!target?.id || !window.confirm('Delete this action item?')) return
    try { await deleteTargetActionItem(sport, target.id, itemId) }
    catch (err) { console.error(err) }
  }

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault()
      const match = (allowedUsers || []).find(email =>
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

  if (!target) return null

  const statusInfo = PIPELINE_STATUSES.find(s => s.id === target.status) || PIPELINE_STATUSES[0]
  const priorityInfo = PRIORITIES.find(p => p.id === target.priority) || PRIORITIES[1]
  const regionColor = REGIONS[target.region]?.color || '#666666'

  const panelStyle = sheetHeight ? { height: sheetHeight } : {}

  return (
    <div
      className={`target-detail-panel ${isOpen ? 'open' : ''}`}
      ref={panelRef}
      style={panelStyle}
    >
      {/* Mobile drag handle */}
      <div className="tdp-drag-handle" onTouchStart={handleDragStart} onMouseDown={handleDragStart}>
        <div className="tdp-drag-indicator" />
      </div>

      {/* Header */}
      <div className="tdp-header" style={{ borderLeftColor: statusInfo.color }}>
        <div className="tdp-header-top">
          {/* Logo */}
          {target.logo ? (
            <div className="tdp-logo">
              <img src={target.logo} alt="" />
            </div>
          ) : null}

          {/* Name + location */}
          <div className="tdp-header-info">
            <h3 className="tdp-name">{target.name}</h3>
            {(target.city || target.state) && (
              <p className="tdp-location">{[target.city, target.state].filter(Boolean).join(', ')}</p>
            )}
          </div>

          {/* Close button */}
          <button className="tdp-close" onClick={onClose} aria-label="Close">&times;</button>
        </div>

        {/* Badges */}
        <div className="tdp-badges">
          <span className="tdp-badge" style={{ backgroundColor: statusInfo.color }}>
            {statusInfo.label}
          </span>
          <span className="tdp-badge" style={{ backgroundColor: priorityInfo.color }}>
            {priorityInfo.label}
          </span>
          {target.region && (
            <span className="tdp-badge" style={{ backgroundColor: regionColor }}>
              {target.region}
            </span>
          )}
        </div>

        {/* Quick status select */}
        {isUserAllowed && onStatusChange && (
          <div className="tdp-status-row">
            <select
              className="tdp-status-select"
              value={target.status}
              onChange={(e) => onStatusChange(target.id, e.target.value)}
            >
              {PIPELINE_STATUSES.map(s => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tdp-tabs">
        {['info', 'vitals', 'intel', 'activity', 'actions'].map(tab => (
          <button
            key={tab}
            className={`tdp-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'info' ? 'Details' : tab === 'vitals' ? 'Vitals' : tab === 'intel' ? 'Intel' : tab === 'activity' ? 'Activity' : 'Actions'}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="tdp-content">

        {/* ── Details Tab ── */}
        {activeTab === 'info' && (
          <div className="tdp-tab-pane">
            {target.headCoach && <Row label="Head Coach" value={target.headCoach} />}
            {(target.city || target.state) && (
              <Row label="Location" value={[target.city, target.state].filter(Boolean).join(', ')} />
            )}
            {target.region && <Row label="Region" value={target.region} />}
            {target.priority && (
              <Row label="Priority" value={priorityInfo.label} />
            )}
            {(target.contactEmail || target.contactPhone) && (
              <div className="tdp-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                <span className="tdp-label">Contact</span>
                <div className="tdp-contact-info">
                  {target.contactEmail && (
                    <a href={`mailto:${target.contactEmail}`} className="tdp-link">{target.contactEmail}</a>
                  )}
                  {target.contactPhone && (
                    <a href={`tel:${target.contactPhone}`} className="tdp-link">{formatPhone(target.contactPhone)}</a>
                  )}
                </div>
              </div>
            )}
            {isUserAllowed && (
              <div className="tdp-actions">
                <button className="tdp-edit-btn" onClick={() => onEdit(target)}>Edit</button>
                <button className="tdp-delete-btn" onClick={() => onDelete(target.id)}>Delete</button>
              </div>
            )}
          </div>
        )}

        {/* ── Vitals Tab ── */}
        {activeTab === 'vitals' && (
          <div className="tdp-tab-pane">
            {target.headCoach && <Row label="Head Coach" value={target.headCoach} />}
            {target.contactEmail && (
              <div className="tdp-row">
                <span className="tdp-label">Email</span>
                <a href={`mailto:${target.contactEmail}`} className="tdp-link">{target.contactEmail}</a>
              </div>
            )}
            {target.contactPhone && (
              <div className="tdp-row">
                <span className="tdp-label">Phone</span>
                <a href={`tel:${target.contactPhone}`} className="tdp-link">{formatPhone(target.contactPhone)}</a>
              </div>
            )}
            {target.twitter && (
              <div className="tdp-row">
                <span className="tdp-label">Twitter/X</span>
                <a href={`https://twitter.com/${target.twitter.replace('@','')}`} target="_blank" rel="noopener noreferrer" className="tdp-link">{target.twitter}</a>
              </div>
            )}
            {target.instagram && (
              <div className="tdp-row">
                <span className="tdp-label">Instagram</span>
                <a href={`https://instagram.com/${target.instagram.replace('@','')}`} target="_blank" rel="noopener noreferrer" className="tdp-link">{target.instagram}</a>
              </div>
            )}
            {!target.headCoach && !target.contactEmail && !target.contactPhone && !target.twitter && !target.instagram && (
              <p className="tdp-empty">No contact information available.</p>
            )}

            {/* Ranking History */}
            {isUserAllowed && (
              <div className="tdp-ranking-section">
                <h4 className="tdp-ranking-title">Ranking History</h4>
                <div className="tdp-ranking-current">
                  <span className="tdp-ranking-current-label">Current:</span>
                  <span className="tdp-ranking-current-value">{latestRanking || '—'}</span>
                </div>
                <div className="tdp-ranking-form">
                  <input
                    type="text"
                    className="tdp-ranking-input"
                    value={newRanking}
                    onChange={(e) => setNewRanking(e.target.value)}
                    placeholder="e.g. #5 National"
                  />
                  <button
                    className="tdp-ranking-add-btn"
                    onClick={handleAddRanking}
                    disabled={rankingLoading || !newRanking.trim()}
                  >
                    {rankingLoading ? '...' : 'Add'}
                  </button>
                </div>
                {rankingHistory.length > 0 ? (
                  <div className="tdp-ranking-list">
                    {rankingHistory.slice(0, 10).map(m => (
                      <div key={m.id} className="tdp-ranking-item">
                        <div className="tdp-ranking-info">
                          <span className="tdp-ranking-value">{m.ranking}</span>
                          <span className="tdp-ranking-date">
                            {new Date(m.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>
                        <button className="tdp-ranking-delete" onClick={() => handleDeleteRanking(m.id)}>&times;</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="tdp-empty">No ranking history yet.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Intel Tab ── */}
        {activeTab === 'intel' && (
          <div className="tdp-tab-pane">
            {target.competition && <Row label="Current Competition" value={target.competition} />}
            {target.competitionDetails && <Row label="Competition Details" value={target.competitionDetails} multiline />}
            {target.strengths && <Row label="Strengths / Why Target" value={target.strengths} multiline />}
            {target.notes && <Row label="Notes" value={target.notes} multiline />}
            {!target.competition && !target.competitionDetails && !target.strengths && !target.notes && (
              <p className="tdp-empty">No intel available.</p>
            )}
            {target.addedBy && (
              <div className="tdp-meta">
                <p className="tdp-meta-text">
                  Added by {target.addedBy}
                  {target.timestamp && <> on {new Date(target.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</>}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── Actions Tab ── */}
        {activeTab === 'actions' && (
          <div className="tdp-tab-pane">
            {isUserAllowed && (
              <>
                {!showActionForm ? (
                  <div className="tdp-actions-bar">
                    <span className="tdp-actions-bar-label">Action Items</span>
                    <button className="tdp-action-add-btn" onClick={() => setShowActionForm(true)}>+ New Action</button>
                  </div>
                ) : (
                  <div className="tdp-action-form">
                    <div className="tdp-action-form-banner">
                      <div className="tdp-action-form-banner-hed">New Action — {target.name}</div>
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
                        <label className="tdp-action-form-label">Tag Colleagues</label>
                        <div className="tdp-tag-field" style={{ position: 'relative' }}>
                          <div className="tdp-tag-chips">
                            {taggedUsers.map(email => (
                              <span key={email} className="tdp-tag-chip">
                                <span className="tdp-tag-chip-av">{email[0].toUpperCase()}</span>
                                <span className="tdp-tag-chip-name">{email.split('@')[0]}</span>
                                <button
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
                        />
                      </div>
                      <div className="tdp-action-form-footer">
                        <button className="tdp-action-cancel-btn" onClick={() => { setShowActionForm(false); setNewActionText(''); setNewActionDue(''); setTaggedUsers([]); setTagInput('') }}>Cancel</button>
                        <button
                          className="tdp-note-add-btn"
                          onClick={handleAddActionItem}
                          disabled={actionLoading || !newActionText.trim()}
                          style={{ margin: 0, width: 'auto', padding: '7px 16px' }}
                        >
                          {actionLoading ? 'Saving...' : 'Save + Notify →'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* comment-thread action item list */}
            <div className="tdp-action-thread">
              {actionItems.length === 0 ? (
                <p className="tdp-empty">No action items yet.</p>
              ) : (
                actionItems.map(item => {
                  const isDue = item.dueDate && !item.done
                  const isLate = isDue && new Date(item.dueDate + 'T00:00:00') < new Date()
                  return (
                    <div key={item.id} className={`tdp-action-item ${item.done ? 'done' : 'open'}`}>
                      <div className="tdp-thread-spine">
                        <div className="tdp-spine-dot" />
                        <div className="tdp-spine-line" />
                      </div>
                      <div className="tdp-action-body">
                        <div className="tdp-action-item-top">
                          {isUserAllowed && (
                            <button
                              className={`tdp-action-check ${item.done ? 'checked' : ''}`}
                              onClick={() => handleToggleActionDone(item)}
                              aria-label={item.done ? 'Mark incomplete' : 'Mark complete'}
                            >
                              {item.done ? '✓' : ''}
                            </button>
                          )}
                          <p className="tdp-action-text" onClick={isUserAllowed ? () => handleToggleActionDone(item) : undefined}>{item.text}</p>
                          {isUserAllowed && (
                            <button className="tdp-note-delete" onClick={() => handleDeleteActionItem(item.id)}>&times;</button>
                          )}
                        </div>
                        <div className="tdp-action-meta">
                          {item.taggedUsers && item.taggedUsers.map(email => (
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
                          <span className="tdp-action-ts">
                            {item.author?.split('@')[0]} · {item.timestamp && new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* ── Activity Tab ── */}
        {activeTab === 'activity' && (
          <div className="tdp-tab-pane">
            {isUserAllowed && (
              <div className="tdp-note-form">
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add activity note..."
                  rows={3}
                />
                <button
                  className="tdp-note-add-btn"
                  onClick={handleAddNote}
                  disabled={noteLoading || !newNote.trim()}
                >
                  {noteLoading ? 'Adding...' : 'Add Note'}
                </button>
              </div>
            )}
            <div className="tdp-notes-list">
              {notes.length === 0 ? (
                <p className="tdp-empty">No activity notes yet.</p>
              ) : (
                notes.map(note => (
                  <div key={note.id} className="tdp-note-item">
                    <div className="tdp-note-header">
                      <span className="tdp-note-author">{note.author}</span>
                      <span className="tdp-note-time">
                        {note.timestamp && new Date(note.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      {isUserAllowed && (
                        <button className="tdp-note-delete" onClick={() => handleDeleteNote(note.id)}>&times;</button>
                      )}
                    </div>
                    <p className="tdp-note-text">{note.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

// Helper component for simple label/value rows
function Row({ label, value, multiline }) {
  return (
    <div className="tdp-row" style={multiline ? { flexDirection: 'column', alignItems: 'flex-start' } : {}}>
      <span className="tdp-label">{label}</span>
      <span className={multiline ? 'tdp-value tdp-value-multiline' : 'tdp-value'}>{value}</span>
    </div>
  )
}

export default TargetDetailPanel
