import React, { useEffect, useState, useCallback } from 'react'
import { subscribeToUserNotifications, markNotificationRead, markAllNotificationsRead } from '../firebase'
import './InboxDrawer.css'

const getDateGroup = (ts) => {
  if (!ts) return 'OLDER'
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const yestStart = todayStart - 86400000
  const weekStart = todayStart - 6 * 86400000
  if (ts >= todayStart) return 'TODAY'
  if (ts >= yestStart) return 'YESTERDAY'
  if (ts >= weekStart) return new Date(ts).toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()
  return 'LAST 30 DAYS'
}

const formatRowTime = (ts) => {
  if (!ts) return ''
  const d = new Date(ts)
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (ts >= todayStart) {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  }
  return d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })
}

const getSenderInitial = (email) => {
  if (!email) return 'S'
  return email.split('@')[0].charAt(0).toUpperCase()
}

const extractActionText = (msg) => {
  if (!msg) return ''
  const match = msg.match(/:\s*"(.+)"$/)
  return match ? match[1] : msg
}

function InboxDrawer({ isOpen, onClose, user, onNavigateToTarget }) {
  const [notifications, setNotifications] = useState([])

  useEffect(() => {
    if (!user?.email) return
    const unsub = subscribeToUserNotifications(user.email, setNotifications)
    return () => unsub()
  }, [user?.email])

  const unread = notifications.filter(n => !n.read)
  const unreadCount = unread.length

  const handleMarkRead = useCallback(async (notif) => {
    if (!user?.email || notif.read) return
    try { await markNotificationRead(user.email, notif.id) }
    catch (err) { console.error(err) }
  }, [user?.email])

  const handleMarkAllRead = async () => {
    if (!user?.email || unreadCount === 0) return
    try { await markAllNotificationsRead(user.email, unread.map(n => n.id)) }
    catch (err) { console.error(err) }
  }

  const handleClickRow = useCallback(async (notif) => {
    await handleMarkRead(notif)
    if (notif.targetId && onNavigateToTarget) {
      onNavigateToTarget({ targetId: notif.targetId, sport: notif.sport, actionItemId: notif.actionItemId })
      onClose()
    }
  }, [handleMarkRead, onNavigateToTarget, onClose])

  // Sort newest first
  const sorted = [...notifications].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))

  // Build grouped list with date headers
  const grouped = []
  let currentGroup = null
  sorted.forEach(notif => {
    const group = getDateGroup(notif.timestamp)
    if (group !== currentGroup) {
      grouped.push({ type: 'header', label: group })
      currentGroup = group
    }
    grouped.push({ type: 'notif', notif })
  })

  return (
    <>
      {isOpen && <div className="inbox-scrim" onClick={onClose} />}
      <div className={`inbox-panel ${isOpen ? 'open' : ''}`} role="dialog" aria-label="Notifications">

        <div className="inbox-top">
          <div className="inbox-eyebrow">ADI SEL3CT MAP · NOTIFICATIONS</div>
          <div className="inbox-hed">
            INBOX
            {unreadCount > 0 && <span className="inbox-hed-count">{unreadCount}</span>}
          </div>
          <button className="inbox-close-btn" onClick={onClose} aria-label="Close">&times;</button>
        </div>

        <div className="inbox-list">
          {grouped.length === 0 ? (
            <div className="inbox-empty">
              <div className="inbox-empty-icon">✓</div>
              <p>All caught up.</p>
            </div>
          ) : (
            grouped.map((item, idx) => {
              if (item.type === 'header') {
                return (
                  <div key={`hdr-${item.label}-${idx}`} className="inbox-date-label">
                    {item.label}
                  </div>
                )
              }
              const { notif } = item
              const isClickable = !!(notif.targetId && onNavigateToTarget)
              const title = notif.targetName || 'Action Item'
              const preview = extractActionText(notif.message)
              const initial = getSenderInitial(notif.fromUser)

              return (
                <div
                  key={notif.id}
                  className={`inbox-row${notif.read ? '' : ' unread'}${isClickable ? ' clickable' : ''}`}
                  onClick={isClickable ? () => handleClickRow(notif) : undefined}
                  role={isClickable ? 'button' : undefined}
                  tabIndex={isClickable ? 0 : undefined}
                  onKeyDown={isClickable ? (e) => e.key === 'Enter' && handleClickRow(notif) : undefined}
                >
                  {/* Unread dot column */}
                  <div className="inbox-dot-col">
                    {!notif.read && <span className="inbox-unread-dot" />}
                  </div>

                  {/* Square thumbnail */}
                  <div className={`inbox-thumb${notif.read ? '' : ' unread'}`}>
                    <span className="inbox-thumb-initial">{initial}</span>
                  </div>

                  {/* Content */}
                  <div className="inbox-row-content">
                    <div className="inbox-row-title-row">
                      <span className="inbox-row-title">{title}</span>
                      <span className="inbox-row-time">{formatRowTime(notif.timestamp)}</span>
                    </div>
                    {notif.fromUser && (
                      <div className="inbox-row-from">{notif.fromUser.split('@')[0]}</div>
                    )}
                    {preview && (
                      <div className="inbox-row-preview">{preview}</div>
                    )}
                    {isClickable && (
                      <div className="inbox-row-cta">View action item →</div>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="inbox-footer">
          {unreadCount > 0 ? (
            <>
              <span className="inbox-footer-label">{unreadCount} unread</span>
              <button className="inbox-mark-all-btn" onClick={handleMarkAllRead}>
                Mark all read
              </button>
            </>
          ) : (
            <span className="inbox-footer-label">All caught up</span>
          )}
        </div>

        <div className="inbox-ticker">
          <div className="ticker-track">
            {['ADI SEL3CT MAP', 'Tag Your Team', 'Basketball 2026', 'Action Items',
              'ADI SEL3CT MAP', 'Tag Your Team', 'Basketball 2026', 'Action Items'].map((w, i) => (
              <React.Fragment key={i}>
                <span className="t-word">{w}</span>
                <span className="t-pipe">|</span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

export default InboxDrawer
