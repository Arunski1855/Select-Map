// In-memory Firebase stubs — test harness only, never imported in production

let _actionItems = {
  basketball: {
    target001: {
      item1: { id: 'item1', text: 'Review contract renewal terms', author: 'dash@adidasselect.com', taggedUsers: ['sam@adidasselect.com'], dueDate: '2026-12-30', done: false, timestamp: Date.now() - 3600000, targetName: 'Riverside Academy' },
      item2: { id: 'item2', text: 'Follow up on uniform sizing', author: 'sam@adidasselect.com', taggedUsers: [], dueDate: '2026-12-25', done: true, timestamp: Date.now() - 7200000, completedAt: Date.now() - 1000, targetName: 'Riverside Academy' },
    }
  }
}
let _notifications = {
  'dash@adidasselect,com': {
    notif1: { id: 'notif1', type: 'action_item', message: 'sam tagged you on an action item for Riverside Academy: "Review contract renewal terms"', fromUser: 'sam@adidasselect.com', targetName: 'Riverside Academy', timestamp: Date.now() - 1800000, read: false },
    notif2: { id: 'notif2', type: 'action_item', message: 'jordan tagged you on an action item for Westside High: "Confirm delivery timeline"', fromUser: 'jordan@adidasselect.com', targetName: 'Westside High', timestamp: Date.now() - 86400000, read: false },
    notif3: { id: 'notif3', type: 'action_item', message: 'sam tagged you on an action item for Eastview HS: "Schedule site visit"', fromUser: 'sam@adidasselect.com', targetName: 'Eastview HS', timestamp: Date.now() - 172800000, read: true },
  }
}

const _actionItemSubs = {}
const _notifSubs = {}

function _notifyActionSubs(sport, targetId) {
  const key = `${sport}/${targetId}`
  const items = (_actionItems[sport]?.[targetId]) || {}
  ;(_actionItemSubs[key] || []).forEach(cb => cb(Object.values(items)))
}
function _notifyNotifSubs(email) {
  const key = email.replace(/\./g, ',')
  const notifs = _notifications[key] || {}
  ;(_notifSubs[key] || []).forEach(cb => cb(Object.values(notifs)))
}

let _idCounter = 100

export const addTargetActionItem = async (sport, targetId, itemData) => {
  const id = `item${++_idCounter}`
  if (!_actionItems[sport]) _actionItems[sport] = {}
  if (!_actionItems[sport][targetId]) _actionItems[sport][targetId] = {}
  _actionItems[sport][targetId][id] = { ...itemData, id }
  _notifyActionSubs(sport, targetId)
  return id
}

export const subscribeToTargetActionItems = (sport, targetId, callback) => {
  const key = `${sport}/${targetId}`
  if (!_actionItemSubs[key]) _actionItemSubs[key] = []
  _actionItemSubs[key].push(callback)
  const items = (_actionItems[sport]?.[targetId]) || {}
  callback(Object.values(items))
  return () => { _actionItemSubs[key] = _actionItemSubs[key].filter(c => c !== callback) }
}

export const deleteTargetActionItem = async (sport, targetId, itemId) => {
  delete _actionItems[sport]?.[targetId]?.[itemId]
  _notifyActionSubs(sport, targetId)
}

export const updateTargetActionItemStatus = async (sport, targetId, itemId, done) => {
  if (_actionItems[sport]?.[targetId]?.[itemId]) {
    _actionItems[sport][targetId][itemId].done = done
    _actionItems[sport][targetId][itemId].completedAt = done ? Date.now() : null
  }
  _notifyActionSubs(sport, targetId)
}

export const addUserNotification = async (email, notifData) => {
  const key = email.replace(/\./g, ',')
  const id = `notif${++_idCounter}`
  if (!_notifications[key]) _notifications[key] = {}
  _notifications[key][id] = { ...notifData, id }
  _notifyNotifSubs(email)
}

export const subscribeToUserNotifications = (email, callback) => {
  const key = email.replace(/\./g, ',')
  if (!_notifSubs[key]) _notifSubs[key] = []
  _notifSubs[key].push(callback)
  const notifs = _notifications[key] || {}
  callback(Object.values(notifs))
  return () => { _notifSubs[key] = _notifSubs[key].filter(c => c !== callback) }
}

export const markNotificationRead = async (email, notifId) => {
  const key = email.replace(/\./g, ',')
  if (_notifications[key]?.[notifId]) _notifications[key][notifId].read = true
  _notifyNotifSubs(email)
}

export const markAllNotificationsRead = async (email, notifIds) => {
  const key = email.replace(/\./g, ',')
  notifIds.forEach(id => { if (_notifications[key]?.[id]) _notifications[key][id].read = true })
  _notifyNotifSubs(email)
}

// Basketball tier migration stubs
export const getBasketballTierMigrationPreview = async () => ({
  archivedExcluded: 2,
  records: [
    { id: 'prog1', name: 'Sarasota HS',      kind: 'program', fbPath: 'programs/basketball', currentTier: 'Gold',   suggestedTier: 'Stripes'  },
    { id: 'prog2', name: 'Charlotte HS',     kind: 'program', fbPath: 'programs/basketball', currentTier: 'Silver', suggestedTier: 'Regional' },
    { id: 'tgt1',  name: 'Lakeview Academy', kind: 'target',  fbPath: 'targetPrograms/basketball', currentTier: 'Gold', suggestedTier: 'Stripes' },
    { id: 'prog3', name: 'Combine Academy',  kind: 'program', fbPath: 'programs/basketball', currentTier: 'Bronze', suggestedTier: ''         },
    { id: 'prog4', name: 'Westside Prep',    kind: 'program', fbPath: 'programs/basketball', currentTier: '',       suggestedTier: ''         },
  ],
})

export const executeBasketballTierMigration = async (assignments) => Object.keys(assignments).length

// Stubs for other firebase exports used by components we don't test here
export const addTargetNote = async () => {}
export const subscribeToTargetNotes = (a, b, cb) => { cb([]); return () => {} }
export const deleteTargetNote = async () => {}
export const addTargetRankingMetric = async () => {}
export const subscribeToTargetRankingMetrics = (a, b, cb) => { cb([]); return () => {} }
export const deleteTargetRankingMetric = async () => {}
