import React, { useEffect, useState } from 'react'
import { subscribeToUserNotifications, markNotificationRead, markAllNotificationsRead } from '../firebase'
import './InboxDrawer.css'

function InboxDrawer({ isOpen, onClose, user }) {
  const [notifications, setNotifications] = useState([])

  useEffect(() => {
    if (!user?.email) return
    const unsub = subscribeToUserNotifications(user.email, setNotifications)
    return () => unsub()
  }, [user?.email])

  const unreadCount = notifications.filter(n => !n.read).length

  const handleMarkRead = async (notif) => {
    if (notif.read || !user?.email) return
    try { await markNotificationRead(user.email, notif.id) }
    catch (err) { console.error(err) }
  }

  const handleMarkAllRead = async () => {
    if (!user?.email) return
    const unreadIds = notifications.filter(n => !n.read).map(n => n.id)
    if (unreadIds.length === 0) return
    try { await markAllNotificationsRead(user.email, unreadIds) }
    catch (err) { console.error(err) }
  }

  return (
    <>
      {isOpen && <div className="inbox-backdrop" onClick={onClose} />}
      <div className={`inbox-drawer ${isOpen ? 'open' : ''}`}>
        <div className="inbox-header">
          <div className="inbox-title-row">
            <h3 className="inbox-title">Inbox</h3>
            {unreadCount > 0 && (
              <span className="inbox-unread-badge">{unreadCount}</span>
            )}
          </div>
          <div className="inbox-header-actions">
            {unreadCount > 0 && (
              <button className="inbox-mark-all-btn" onClick={handleMarkAllRead}>
                Mark all read
              </button>
            )}
            <button className="inbox-close-btn" onClick={onClose}>&times;</button>
          </div>
        </div>

        <div className="inbox-list">
          {notifications.length === 0 ? (
            <div className="inbox-empty">
              <p>No notifications yet.</p>
            </div>
          ) : (
            notifications.map(notif => (
              <div
                key={notif.id}
                className={`inbox-item ${notif.read ? 'read' : 'unread'}`}
                onClick={() => handleMarkRead(notif)}
              >
                {!notif.read && <span className="inbox-dot" />}
                <div className="inbox-item-content">
                  <p className="inbox-item-message">{notif.message}</p>
                  <span className="inbox-item-time">
                    {notif.timestamp && new Date(notif.timestamp).toLocaleDateString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric'
                    })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}

export default InboxDrawer
