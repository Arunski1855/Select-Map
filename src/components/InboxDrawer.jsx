import React, { useEffect, useState, useCallback } from 'react'
import { subscribeToUserNotifications, markNotificationRead, markAllNotificationsRead } from '../firebase'
import './InboxDrawer.css'

function InboxDrawer({ isOpen, onClose, user, onNavigateToTarget, onNavigateToProgram }) {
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
    if (notif.programId && onNavigateToProgram) {
      onNavigateToProgram({ programId: notif.programId, sport: notif.sport, actionItemId: notif.actionItemId })
      onClose()
    } else if (notif.targetId && onNavigateToTarget) {
      onNavigateToTarget({ targetId: notif.targetId, sport: notif.sport, actionItemId: notif.actionItemId })
      onClose()
    }
  }, [handleMarkRead, onNavigateToTarget, onNavigateToProgram, onClose])

  const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    const diff = Date.now() - ts
    if (diff < 60000) return 'now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    if (diff < 604800000) return d.toLocaleDateString('en-US', { weekday: 'short' })
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const sorted = [...unread, ...notifications.filter(n => n.read)]

  // Pull just the quoted action text out of the standard message format:
  // "X tagged you on an action item for Y: "Z""
  // Falls back to the full message for older formats.
  const extractActionText = (msg) => {
    if (!msg) return ''
    const match = msg.match(/:\s*"(.+)"$/)
    return match ? match[1] : msg
  }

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
          {sorted.length === 0 ? (
            <div className="inbox-empty">
              <div className="inbox-empty-icon">✓</div>
              <p>All caught up.</p>
            </div>
          ) : (
            sorted.map((notif) => {
              const isClickable = !!(notif.targetId && onNavigateToTarget) || !!(notif.programId && onNavigateToProgram)
              return (
                <div
                  key={notif.id}
                  className={`inbox-row${notif.read ? '' : ' unread'}${isClickable ? ' clickable' : ''}`}
                  onClick={isClickable ? () => handleClickRow(notif) : undefined}
                  role={isClickable ? 'button' : undefined}
                  tabIndex={isClickable ? 0 : undefined}
                  onKeyDown={isClickable ? (e) => e.key === 'Enter' && handleClickRow(notif) : undefined}
                >
                  <div className="inbox-row-bar" />
                  <div className="inbox-row-content">
                    <div className="inbox-row-meta">
                      <span className="inbox-row-sender">
                        {notif.fromUser?.split('@')[0] || 'Team'}
                      </span>
                      {(notif.targetName || notif.programName) && (
                        <span className="inbox-row-school">{notif.targetName || notif.programName}</span>
                      )}
                      <span className="inbox-row-time">{formatTime(notif.timestamp)}</span>
                      {!notif.read && <span className="inbox-row-dot" />}
                    </div>
                    <div className="inbox-row-msg">
                      {extractActionText(notif.message)}
                    </div>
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
