import React, { useEffect, useState, useCallback } from 'react'
import { subscribeToUserNotifications, markNotificationRead, markAllNotificationsRead } from '../firebase'
import './InboxDrawer.css'

function InboxDrawer({ isOpen, onClose, user }) {
  const [notifications, setNotifications] = useState([])
  const [dismissingId, setDismissingId] = useState(null)

  useEffect(() => {
    if (!user?.email) return
    const unsub = subscribeToUserNotifications(user.email, setNotifications)
    return () => unsub()
  }, [user?.email])

  const unread = notifications.filter(n => !n.read)
  const unreadCount = unread.length

  const handleDismissTop = useCallback(async () => {
    if (!user?.email || unread.length === 0) return
    const top = unread[0]
    setDismissingId(top.id)
    setTimeout(async () => {
      try { await markNotificationRead(user.email, top.id) }
      catch (err) { console.error(err) }
      setDismissingId(null)
    }, 300)
  }, [user?.email, unread])

  const handleMarkAllRead = async () => {
    if (!user?.email || unreadCount === 0) return
    try { await markAllNotificationsRead(user.email, unread.map(n => n.id)) }
    catch (err) { console.error(err) }
  }

  // Show up to 4 stacked cards (unread first, then read)
  const stackItems = [...unread, ...notifications.filter(n => n.read)].slice(0, 4)

  return (
    <>
      {isOpen && <div className="inbox-scrim" onClick={onClose} />}
      <div className={`inbox-panel ${isOpen ? 'open' : ''}`}>
        {/* SEL3CT header with magenta glow */}
        <div className="inbox-top">
          <div className="inbox-eyebrow">ADI SEL3CT MAP · Notifications</div>
          <div className="inbox-hed">
            INBOX <span className="inbox-hed-count">{unreadCount}</span>
          </div>
          <button className="inbox-close-btn" onClick={onClose}>&times;</button>
        </div>

        {/* Stacked notification cards */}
        <div className="notif-stage">
          {stackItems.length === 0 ? (
            <div className="inbox-empty">
              <p>All caught up.</p>
            </div>
          ) : (
            <>
              {/* Ghost layers so the depth stack always shows, even with 1 card */}
              {stackItems.length < 3 && <div className="notif-card notif-ghost" data-depth="2" />}
              {stackItems.length < 2 && <div className="notif-card notif-ghost" data-depth="1" />}
              {stackItems.map((notif, i) => (
                <div
                  key={notif.id}
                  className={`notif-card ${notif.id === dismissingId ? 'dismissing' : ''}`}
                  data-depth={i}
                >
                  <div className="notif-from">
                    <span className="notif-nameplate">{notif.fromUser?.split('@')[0] || 'Team'}</span>
                    <span className="notif-verb">tagged you</span>
                  </div>
                  <div className="notif-text">{notif.message}</div>
                  <div className="notif-foot">
                    {notif.targetName && (
                      <span className="notif-school">{notif.targetName}</span>
                    )}
                    <span className="notif-time">
                      {notif.timestamp && new Date(notif.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                    {i === 0 && !notif.read && (
                      <button className="notif-dismiss" onClick={handleDismissTop}>DISMISS</button>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Count label */}
        {stackItems.length > 0 && (
          <div className="stack-count">
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`
              : 'All caught up'}
            {unreadCount > 1 && (
              <button className="inbox-mark-all-btn" onClick={handleMarkAllRead}>Mark all read</button>
            )}
          </div>
        )}

        {/* ADI SEL3CT ticker tape */}
        <div className="inbox-ticker">
          <div className="ticker-track">
            <span className="t-word">ADI SEL3CT MAP</span>
            <span className="t-pipe">|</span>
            <span className="t-word">Tag Your Team</span>
            <span className="t-pipe">|</span>
            <span className="t-word">Basketball 2026</span>
            <span className="t-pipe">|</span>
            <span className="t-word">Action Items</span>
            <span className="t-pipe">|</span>
            <span className="t-word">ADI SEL3CT MAP</span>
            <span className="t-pipe">|</span>
            <span className="t-word">Tag Your Team</span>
            <span className="t-pipe">|</span>
            <span className="t-word">Basketball 2026</span>
            <span className="t-pipe">|</span>
            <span className="t-word">Action Items</span>
            <span className="t-pipe">|</span>
          </div>
        </div>
      </div>
    </>
  )
}

export default InboxDrawer
