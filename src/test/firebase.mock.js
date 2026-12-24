// In-memory Firebase stubs — test harness only, never imported in production

// ── Sample data ─────────────────────────────────────────────────────────────

const MOCK_USER = {
  email: 'dash@adisel3ct.com',
  displayName: 'Dash',
  uid: 'mock-uid-dash',
  getIdToken: () => Promise.resolve('stub-token'),
}

const _programs = {
  basketball: [
    { id: 'bball1', name: 'Riverside Elite', city: 'Riverside', state: 'CA', tier: 'Sel3ct', isSelect: true, gender: 'boys', logo: '', coordinates: [33.98, -117.37], region: 'West' },
    { id: 'bball2', name: 'Westside Prep', city: 'Los Angeles', state: 'CA', tier: 'Stripes', isSelect: true, gender: 'boys', logo: '', coordinates: [34.05, -118.24], region: 'West' },
    { id: 'bball3', name: 'Eastview HS', city: 'Atlanta', state: 'GA', tier: 'Regional', isSelect: true, gender: 'girls', logo: '', coordinates: [33.75, -84.39], region: 'South' },
  ],
  football: [
    { id: 'fb1', name: 'KC Warriors', city: 'Kansas City', state: 'MO', level: 'Mahomes', isSelect: true, logo: '', coordinates: [39.09, -94.57], region: 'Midwest' },
    { id: 'fb2', name: 'Chicago Storm', city: 'Chicago', state: 'IL', level: 'Mahomes', isSelect: true, logo: '', coordinates: [41.88, -87.63], region: 'Midwest' },
    { id: 'st1', name: 'Dallas Blaze', city: 'Dallas', state: 'TX', level: 'Gold', isSelect: true, logo: '', coordinates: [32.78, -96.80], region: 'South' },
  ],
  sterling: [],
  'all-football': [],
  '3ssb': [
    { id: '3ssb1', name: 'NYC Ballers', city: 'New York', state: 'NY', logo: '', coordinates: [40.71, -74.01], region: 'Northeast' },
  ],
  events: [],
}

const _targets = [
  { id: 'tgt1', name: 'Highland Academy', city: 'Memphis', state: 'TN', sport: 'basketball', status: 'contacted', priority: 'high', headCoach: 'Coach Williams', contactEmail: 'coach@highland.edu', contactPhone: '901-555-1234' },
  { id: 'tgt2', name: 'Sarasota Select', city: 'Sarasota', state: 'FL', sport: 'basketball', status: 'in_discussion', priority: 'medium', headCoach: 'Coach Davis' },
  { id: 'tgt3', name: 'Mountain View Elite', city: 'Denver', state: 'CO', sport: 'football', status: 'identified', priority: 'low' },
]

let _actionItems = {
  basketball: {
    tgt1: {
      item1: { id: 'item1', text: 'Review contract renewal terms', author: 'dash@adisel3ct.com', taggedUsers: ['sam@adisel3ct.com'], dueDate: '2026-12-30', done: false, timestamp: Date.now() - 3600000, targetName: 'Highland Academy' },
      item2: { id: 'item2', text: 'Follow up on uniform sizing', author: 'sam@adisel3ct.com', taggedUsers: [], dueDate: '2026-12-25', done: true, timestamp: Date.now() - 7200000, completedAt: Date.now() - 1000, targetName: 'Highland Academy' },
    }
  }
}

let _notifications = {
  'dash@adisel3ct,com': {
    notif1: { id: 'notif1', type: 'action_item', message: 'Sam tagged you on an action item for Highland Academy: "Review contract renewal terms"', fromUser: 'sam@adisel3ct.com', targetName: 'Highland Academy', timestamp: Date.now() - 1800000, read: false },
    notif2: { id: 'notif2', type: 'action_item', message: 'Jordan tagged you on an action item for Sarasota Select: "Confirm delivery timeline"', fromUser: 'jordan@adisel3ct.com', targetName: 'Sarasota Select', timestamp: Date.now() - 86400000, read: false },
    notif3: { id: 'notif3', type: 'action_item', message: 'Sam tagged you on an action item for Eastview HS: "Schedule site visit"', fromUser: 'sam@adisel3ct.com', targetName: 'Eastview HS', timestamp: Date.now() - 172800000, read: true },
  }
}

// ── Auth ─────────────────────────────────────────────────────────────────────

export const signIn = async () => MOCK_USER
export const logOut = async () => {}
export const onAuthChange = (callback) => {
  // Immediately report as signed in
  setTimeout(() => callback(MOCK_USER), 0)
  return () => {}
}

// ── Allowed users ────────────────────────────────────────────────────────────

const _allowedUsersSubs = []
export const subscribeToAllowedUsers = (callback) => {
  _allowedUsersSubs.push(callback)
  // Return as object (keyed by push ID) matching Firebase RTDB structure
  // App calls allowedUsers.find() and .length so this must be an array
  callback([
    { email: 'dash@adisel3ct.com', tabs: ['3ssb'] },
    { email: 'sam@adisel3ct.com', tabs: [] },
    { email: 'jordan@adisel3ct.com', tabs: [] },
  ])
  return () => {}
}
export const addAllowedUser = async () => {}
export const removeAllowedUser = async () => {}
export const updateUserTabAccess = async () => {}

// ── Programs ─────────────────────────────────────────────────────────────────

const _programSubs = {}
export const subscribeToPrograms = (tab, callback) => {
  if (!_programSubs[tab]) _programSubs[tab] = []
  _programSubs[tab].push(callback)
  // Call synchronously to simulate Firebase's cached-data path, which is
  // the condition that triggered the tab-switch zero-programs bug.
  callback(_programs[tab] || [])
  return () => {}
}
export const addProgram = async (tab, program) => program
export const deleteProgram = async () => {}
export const editProgram = async () => {}
export const archiveProgram = async () => {}
export const restoreProgram = async () => {}
export const subscribeToArchivedPrograms = (tab, callback) => { callback({}); return () => {} }

// ── Program history ───────────────────────────────────────────────────────────

export const addProgramHistory = async () => {}
export const subscribeToProgramHistory = (tab, id, callback) => { callback([]); return () => {} }
export const addRankingMetric = async () => {}

// ── Events ────────────────────────────────────────────────────────────────────

export const subscribeToEvents = (callback) => { callback([]); return () => {} }
export const addEvent = async () => {}
export const deleteEvent = async () => {}
export const editEvent = async () => {}
export const linkEventToPrograms = async () => {}
export const subscribeToCompetitorEvents = (callback) => { callback([]); return () => {} }
export const addCompetitorEvent = async () => {}
export const updateCompetitorEvent = async () => {}
export const deleteCompetitorEvent = async () => {}

// ── Notes / schedule (unused in main UI but imported) ────────────────────────

export const addNote = async () => {}
export const deleteNote = async () => {}
export const subscribeToNotes = (a, b, cb) => { cb([]); return () => {} }
export const addScheduleEntry = async () => {}
export const deleteScheduleEntry = async () => {}
export const subscribeToSchedule = (a, b, cb) => { cb([]); return () => {} }

// ── Targets ───────────────────────────────────────────────────────────────────

const _targetSubs = {}
export const subscribeToTargetPrograms = (sport, callback) => {
  if (!_targetSubs[sport]) _targetSubs[sport] = []
  _targetSubs[sport].push(callback)
  const data = _targets.filter(t => !sport || sport === 'all' || t.sport === sport)
  setTimeout(() => callback(data), 0)
  return () => {}
}
export const addTargetProgram = async (sport, data) => ({ ...data, id: `tgt${Date.now()}` })
export const editTargetProgram = async () => {}
export const deleteTargetProgram = async () => {}

// ── Target notes ─────────────────────────────────────────────────────────────

export const addTargetNote = async () => {}
export const subscribeToTargetNotes = (a, b, cb) => { cb([]); return () => {} }
export const deleteTargetNote = async () => {}

// ── Target ranking metrics ────────────────────────────────────────────────────

export const addTargetRankingMetric = async () => {}
export const subscribeToTargetRankingMetrics = (a, b, cb) => { cb([]); return () => {} }
export const deleteTargetRankingMetric = async () => {}

// ── Contracts ─────────────────────────────────────────────────────────────────

export const subscribeToAllContractDetails = (tab, callback) => {
  if (typeof callback === 'function') {
    callback({ basketball: {}, football: {}, sterling: {}, 'all-football': {}, '3ssb': {} })
  }
  return () => {}
}

// ── Action items ──────────────────────────────────────────────────────────────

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
}

// Program Action Items (mirror of target action items for programs in DetailPanel)
let _programActionItems = {}
let _programActionItemSubs = {}
const _notifyProgramActionSubs = (sport, programId) => {
  const key = `${sport}/${programId}`
  const items = Object.values(_programActionItems[sport]?.[programId] || {})
  ;(_programActionItemSubs[key] || []).forEach(cb => cb(items))
}

export const addProgramActionItem = async (sport, programId, itemData) => {
  const id = `pitem${++_idCounter}`
  if (!_programActionItems[sport]) _programActionItems[sport] = {}
  if (!_programActionItems[sport][programId]) _programActionItems[sport][programId] = {}
  _programActionItems[sport][programId][id] = { ...itemData, id }
  _notifyProgramActionSubs(sport, programId)
  return id
}

export const subscribeToProgramActionItems = (sport, programId, callback) => {
  const key = `${sport}/${programId}`
  if (!_programActionItemSubs[key]) _programActionItemSubs[key] = []
  _programActionItemSubs[key].push(callback)
  const items = (_programActionItems[sport]?.[programId]) || {}
  callback(Object.values(items))
  return () => { _programActionItemSubs[key] = _programActionItemSubs[key].filter(c => c !== callback) }
}

export const deleteProgramActionItem = async (sport, programId, itemId) => {
  delete _programActionItems[sport]?.[programId]?.[itemId]
  _notifyProgramActionSubs(sport, programId)
}

export const updateProgramActionItemStatus = async (sport, programId, itemId, done) => {
  if (_programActionItems[sport]?.[programId]?.[itemId]) {
    _programActionItems[sport][programId][itemId].done = done
    _programActionItems[sport][programId][itemId].completedAt = done ? Date.now() : null
  }
}

// ── Notifications ─────────────────────────────────────────────────────────────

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

// ── Backup ────────────────────────────────────────────────────────────────────

export const getBackupPin = async () => '0000'

// ── DetailPanel firebase exports ───────────────────────────────────────────────

export const addSocialMetric = async () => {}
export const subscribeToSocialMetrics = (a, b, cb) => { cb([]); return () => {} }
export const deleteSocialMetric = async () => {}
export const subscribeToRankingMetrics = (a, b, cb) => { cb([]); return () => {} }
export const deleteRankingMetric = async () => {}
export const updateRankingMetric = async () => {}
export const subscribeToLinkedEvents = (a, cb) => { cb([]); return () => {} }
export const subscribeToContractDetails = (a, b, cb) => { cb(null); return () => {} }
export const updateContractDetails = async () => {}
export const addContractHistory = async () => {}
export const subscribeToContractHistory = (a, b, cb) => { cb([]); return () => {} }
export const updateProgramHistoricals = async () => {}

// Basketball tier migration stubs
export const getBasketballTierMigrationPreview = async () => ({
  archivedExcluded: 2,
  records: [
    { id: 'prog1', name: 'Prolific Prep',              gender: 'Boys',  city: 'Napa',         state: 'CA', kind: 'program', fbPath: 'programs/basketball', currentTier: 'Gold',   suggestedTier: 'S-Tier'   },
    { id: 'prog2', name: 'DME Academy',                gender: 'Boys',  city: 'Daytona Beach', state: 'FL', kind: 'program', fbPath: 'programs/basketball', currentTier: 'Silver', suggestedTier: 'S-Tier'   },
    { id: 'prog3', name: 'Sarasota HS',                gender: 'Boys',  city: 'Sarasota',     state: 'FL', kind: 'program', fbPath: 'programs/basketball', currentTier: 'Gold',   suggestedTier: 'Stripes'  },
    { id: 'prog4', name: 'Charlotte HS',               gender: 'Boys',  city: 'Charlotte',    state: 'NC', kind: 'program', fbPath: 'programs/basketball', currentTier: 'Silver', suggestedTier: 'Regional' },
    { id: 'prog5', name: 'Combine Academy',            gender: 'Boys',  city: 'Combine',      state: 'NC', kind: 'program', fbPath: 'programs/basketball', currentTier: 'Bronze', suggestedTier: 'Regional' },
    { id: 'prog6', name: 'Archbishop Spalding',        gender: 'Boys',  city: 'Severn',       state: 'MD', kind: 'program', fbPath: 'programs/basketball', currentTier: '',       suggestedTier: 'Regional' },
    { id: 'prog7', name: 'Academy of Central Florida', gender: 'Boys',  city: 'Kissimmee',    state: 'FL', kind: 'program', fbPath: 'programs/basketball', currentTier: '',       suggestedTier: 'Stripes'  },
    { id: 'tgt1',  name: 'Lakeview Academy',           gender: 'Girls', city: 'Atlanta',      state: 'GA', kind: 'target',  fbPath: 'targetPrograms/basketball', currentTier: 'Gold', suggestedTier: 'Stripes' },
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

// Storage / attachment stubs
export const validateAttachmentFile = (file) => {
  if (file.size > 10 * 1024 * 1024) return 'File must be under 10 MB'
  return null
}
export const uploadActionAttachment = async (sport, targetId, itemId, file) => ({
  name: file.name, size: file.size, type: file.type,
  url: `https://stub-storage/${sport}/${targetId}/${itemId}/${file.name}`,
  path: `actionAttachments/${sport}/${targetId}/${itemId}/${file.name}`
})
export const deleteActionAttachment = async () => {}
export const updateTargetActionItem = async (sport, targetId, itemId, updates) => {
  const items = _actionItems[sport]?.[targetId] || {}
  if (items[itemId]) Object.assign(items[itemId], updates)
}
export const uploadPendingAttachments = async (sport, targetId, itemId, files) => {
  const results = []
  for (const f of files) {
    results.push(await uploadActionAttachment(sport, targetId, itemId, f))
  }
  return results
}
