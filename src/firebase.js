import { initializeApp } from 'firebase/app'
import { getDatabase, ref, push, onValue, remove, set, update, get } from 'firebase/database'
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth'
import logger from './utils/logger'

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
}

// Validate required config
if (!firebaseConfig.apiKey || !firebaseConfig.databaseURL) {
  console.error('Firebase configuration missing. Please check your .env.local file or Vercel environment variables.')
  // Show user-friendly error instead of crashing
  const overlay = document.createElement('div')
  Object.assign(overlay.style, { display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#000', color:'#fff', fontFamily:'sans-serif', textAlign:'center', padding:'20px' })

  const inner = document.createElement('div')

  const heading = document.createElement('h1')
  heading.style.color = '#E500A4'
  heading.textContent = 'Configuration Error'

  const msg1 = document.createElement('p')
  msg1.textContent = 'Firebase environment variables are not configured.'

  const msg2 = document.createElement('p')
  Object.assign(msg2.style, { color:'#666', fontSize:'14px' })
  msg2.textContent = 'Please add VITE_FIREBASE_* variables in Vercel.'

  inner.append(heading, msg1, msg2)
  overlay.appendChild(inner)
  document.body.replaceChildren(overlay)
  throw new Error('Firebase configuration missing')
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const database = getDatabase(app)
const auth = getAuth(app)
// Default allowed users from environment (always have access)
const DEFAULT_ALLOWED_USERS = (import.meta.env.VITE_DEFAULT_ALLOWED_USERS || '')
  .split(',')
  .map(email => email.trim().toLowerCase())
  .filter(email => email.length > 0)

// Sanitize email for use as Firebase key (replace '.' with ',')
const sanitizeEmailForKey = (email) => {
  return email.toLowerCase().replace(/\./g, ',')
}

// Sync allowedEmailLookup table for security rules validation.
// Uses update() so concurrent sign-ins never briefly empty the table.
const syncAllowedEmailLookup = async (emails) => {
  const lookupRef = ref(database, 'allowedEmailLookup')

  const lookupData = {}
  emails.forEach(email => {
    const key = sanitizeEmailForKey(email)
    lookupData[key] = {
      email: email.toLowerCase(),
      addedAt: Date.now()
    }
  })

  try {
    await update(lookupRef, lookupData)
  } catch (error) {
    logger.log('Email lookup sync pending authentication')
  }
}

// Initialize default allowed users — only runs when a user is authenticated
const initializeAllowedUsers = async () => {
  if (!auth.currentUser) return

  const allowedRef = ref(database, 'allowedUsers')
  onValue(allowedRef, async (snapshot) => {
    const data = snapshot.val()
    const existingEmails = data ? Object.values(data).map(u => u.email.toLowerCase()) : []

    try {
      // Add default users if they don't exist
      for (const email of DEFAULT_ALLOWED_USERS) {
        if (!existingEmails.includes(email.toLowerCase())) {
          const newRef = push(allowedRef)
          await set(newRef, { email: email.toLowerCase(), addedAt: Date.now() })
        }
      }

      // Sync the lookup table for security rules
      const allEmails = [...new Set([...existingEmails, ...DEFAULT_ALLOWED_USERS.map(e => e.toLowerCase())])]
      await syncAllowedEmailLookup(allEmails)
    } catch (error) {
      logger.error('initializeAllowedUsers error:', error)
    }
  }, { onlyOnce: true }, (error) => {
    logger.error('initializeAllowedUsers read error:', error)
  })
}

// Run initialization once auth state is known
onAuthStateChanged(auth, (user) => {
  if (user) initializeAllowedUsers()
})

// Add a program to Firebase
export const addProgram = async (sport, program) => {
  const sportRef = ref(database, `programs/${sport}`)
  const newRef = push(sportRef)
  await set(newRef, { ...program, id: newRef.key })
  return newRef.key
}

// Delete a program from Firebase
export const deleteProgram = async (sport, programId) => {
  const programRef = ref(database, `programs/${sport}/${programId}`)
  await remove(programRef)
}

// Edit/Update a program in Firebase
export const editProgram = async (sport, program) => {
  const programRef = ref(database, `programs/${sport}/${program.id}`)

  // Debug: Log auth state when edit is attempted
  const currentUser = auth.currentUser
  logger.log('=== EDIT PROGRAM DEBUG ===')
  logger.log('Auth current user:', currentUser ? currentUser.email : 'NULL (not authenticated)')
  logger.log('Auth user UID:', currentUser?.uid || 'N/A')
  logger.log('Program path:', `programs/${sport}/${program.id}`)

  if (!currentUser) {
    logger.error('EDIT BLOCKED: No authenticated user!')
    throw new Error('You must be logged in to edit programs. Please log out and log back in.')
  }

  try {
    await set(programRef, program)
    logger.log('Edit successful!')
  } catch (error) {
    logger.error('Edit program error:', error.code, error.message)
    logger.error('Full error:', error)
    throw error
  }
}

// Update program historicals
export const updateProgramHistoricals = async (sport, programId, historicals) => {
  const programRef = ref(database, `programs/${sport}/${programId}/historicals`)
  await set(programRef, historicals)
}

// Subscribe to programs (real-time updates)
export const subscribeToPrograms = (sport, callback) => {
  const sportRef = ref(database, `programs/${sport}`)
  const unsubscribe = onValue(sportRef, (snapshot) => {
    const data = snapshot.val()
    const programs = data ? Object.values(data) : []
    callback(programs)
  }, (error) => {
    logger.error('Firebase error:', error)
    callback([])
  })
  return unsubscribe
}

// Authentication functions
export const signIn = (email, password) => {
  return signInWithEmailAndPassword(auth, email, password)
}

export const logOut = () => {
  return signOut(auth)
}

export const onAuthChange = (callback) => {
  return onAuthStateChanged(auth, callback)
}

// Allowed users functions
// Returns array of { email, tabs?, key } objects; tabs absent = access to all tabs
export const subscribeToAllowedUsers = (callback) => {
  const allowedRef = ref(database, 'allowedUsers')
  return onValue(allowedRef, (snapshot) => {
    const data = snapshot.val()
    const users = data
      ? Object.entries(data).map(([key, u]) => ({
          key,
          email: u.email.toLowerCase(),
          tabs: u.tabs || null,
        }))
      : []
    callback(users)
  }, (error) => {
    logger.error('Firebase allowedUsers error:', error)
    callback([])
  })
}

export const addAllowedUser = async (email) => {
  const normalizedEmail = email.toLowerCase()
  const allowedRef = ref(database, 'allowedUsers')
  const newRef = push(allowedRef)
  await set(newRef, { email: normalizedEmail, addedAt: Date.now() })

  // Also add to lookup table for security rules
  const lookupRef = ref(database, `allowedEmailLookup/${sanitizeEmailForKey(normalizedEmail)}`)
  await set(lookupRef, { email: normalizedEmail, addedAt: Date.now() })
}

// Grant or revoke access to a restricted tab for a user
// tabs: array of tab ids the user may access (null = unrestricted = remove the field)
export const updateUserTabAccess = async (userKey, tabs) => {
  const tabsRef = ref(database, `allowedUsers/${userKey}/tabs`)
  if (!tabs || tabs.length === 0) {
    await remove(tabsRef)
  } else {
    await set(tabsRef, tabs)
  }
}

export const removeAllowedUser = async (email) => {
  const normalizedEmail = email.toLowerCase()
  const allowedRef = ref(database, 'allowedUsers')

  return new Promise((resolve, reject) => {
    onValue(allowedRef, async (snapshot) => {
      try {
        const data = snapshot.val()
        if (data) {
          const removes = Object.entries(data)
            .filter(([, value]) => value.email.toLowerCase() === normalizedEmail)
            .map(([key]) => remove(ref(database, `allowedUsers/${key}`)))
          await Promise.all(removes)
        }

        const lookupRef = ref(database, `allowedEmailLookup/${sanitizeEmailForKey(normalizedEmail)}`)
        await remove(lookupRef)

        resolve()
      } catch (err) {
        logger.error('removeAllowedUser error:', err)
        reject(err)
      }
    }, { onlyOnce: true }, reject)
  })
}

// Add program history entry
export const addProgramHistory = async (sport, programId, action, userEmail, details = {}) => {
  const historyRef = ref(database, `history/${sport}/${programId}`)
  const newRef = push(historyRef)
  await set(newRef, {
    id: newRef.key,
    action,
    userEmail,
    timestamp: Date.now(),
    details
  })
}

// Get program history
export const subscribeToProgramHistory = (sport, programId, callback) => {
  const historyRef = ref(database, `history/${sport}/${programId}`)
  return onValue(historyRef, (snapshot) => {
    const data = snapshot.val()
    const history = data ? Object.values(data).sort((a, b) => b.timestamp - a.timestamp) : []
    callback(history)
  })
}

// Event CRUD functions
export const addEvent = async (eventData) => {
  const eventsRef = ref(database, 'events')
  const newRef = push(eventsRef)
  await set(newRef, { ...eventData, id: newRef.key })
  return newRef.key
}

export const deleteEvent = async (eventId) => {
  const eventRef = ref(database, `events/${eventId}`)
  await remove(eventRef)
}

export const editEvent = async (eventData) => {
  const eventRef = ref(database, `events/${eventData.id}`)
  await set(eventRef, eventData)
}

export const subscribeToEvents = (callback) => {
  const eventsRef = ref(database, 'events')
  const unsubscribe = onValue(eventsRef, (snapshot) => {
    const data = snapshot.val()
    const events = data ? Object.values(data) : []
    callback(events)
  }, (error) => {
    logger.error('Firebase events error:', error)
    callback([])
  })
  return unsubscribe
}

// Internal notes for programs
export const addNote = async (sport, programId, noteData) => {
  const notesRef = ref(database, `notes/${sport}/${programId}`)
  const newRef = push(notesRef)
  await set(newRef, { ...noteData, id: newRef.key })
  return newRef.key
}

export const deleteNote = async (sport, programId, noteId) => {
  const noteRef = ref(database, `notes/${sport}/${programId}/${noteId}`)
  await remove(noteRef)
}

export const subscribeToNotes = (sport, programId, callback) => {
  const notesRef = ref(database, `notes/${sport}/${programId}`)
  return onValue(notesRef, (snapshot) => {
    const data = snapshot.val()
    const notes = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : []
    callback(notes)
  }, (error) => {
    logger.error('Firebase notes error:', error)
    callback([])
  })
}

// Schedule/results for programs
export const addScheduleEntry = async (sport, programId, entry) => {
  const schedRef = ref(database, `schedule/${sport}/${programId}`)
  const newRef = push(schedRef)
  await set(newRef, { ...entry, id: newRef.key })
  return newRef.key
}

export const deleteScheduleEntry = async (sport, programId, entryId) => {
  const entryRef = ref(database, `schedule/${sport}/${programId}/${entryId}`)
  await remove(entryRef)
}

export const subscribeToSchedule = (sport, programId, callback) => {
  const schedRef = ref(database, `schedule/${sport}/${programId}`)
  return onValue(schedRef, (snapshot) => {
    const data = snapshot.val()
    const entries = data ? Object.values(data).sort((a, b) => (a.date || '').localeCompare(b.date || '')) : []
    callback(entries)
  }, (error) => {
    logger.error('Firebase schedule error:', error)
    callback([])
  })
}

// Social metrics tracking (Instagram follower snapshots)
export const addSocialMetric = async (sport, programId, metricData) => {
  const metricsRef = ref(database, `socialMetrics/${sport}/${programId}`)
  const newRef = push(metricsRef)
  await set(newRef, { ...metricData, id: newRef.key })
  return newRef.key
}

export const subscribeToSocialMetrics = (sport, programId, callback) => {
  const metricsRef = ref(database, `socialMetrics/${sport}/${programId}`)
  return onValue(metricsRef, (snapshot) => {
    const data = snapshot.val()
    const metrics = data ? Object.values(data).sort((a, b) => (a.date || '').localeCompare(b.date || '')) : []
    callback(metrics)
  }, (error) => {
    logger.error('Firebase social metrics error:', error)
    callback([])
  })
}

export const deleteSocialMetric = async (sport, programId, metricId) => {
  const metricRef = ref(database, `socialMetrics/${sport}/${programId}/${metricId}`)
  await remove(metricRef)
}

// Ranking metrics tracking (National & State ranking snapshots over time)
export const addRankingMetric = async (sport, programId, metricData) => {
  const metricsRef = ref(database, `rankingMetrics/${sport}/${programId}`)
  const newRef = push(metricsRef)
  await set(newRef, { ...metricData, id: newRef.key })
  return newRef.key
}

export const subscribeToRankingMetrics = (sport, programId, callback) => {
  const metricsRef = ref(database, `rankingMetrics/${sport}/${programId}`)
  return onValue(metricsRef, (snapshot) => {
    const data = snapshot.val()
    const metrics = data ? Object.values(data).sort((a, b) => (a.date || '').localeCompare(b.date || '')) : []
    callback(metrics)
  }, (error) => {
    logger.error('Firebase ranking metrics error:', error)
    callback([])
  })
}

export const deleteRankingMetric = async (sport, programId, metricId) => {
  const metricRef = ref(database, `rankingMetrics/${sport}/${programId}/${metricId}`)
  await remove(metricRef)
}

export const updateRankingMetric = async (sport, programId, metricId, updates) => {
  const metricRef = ref(database, `rankingMetrics/${sport}/${programId}/${metricId}`)
  await update(metricRef, updates)
}

// Soft delete (archive) a program instead of permanent deletion
export const archiveProgram = async (sport, programId) => {
  const programRef = ref(database, `programs/${sport}/${programId}`)
  return new Promise((resolve, reject) => {
    onValue(programRef, async (snapshot) => {
      const data = snapshot.val()
      if (data) {
        try {
          await set(programRef, { ...data, isArchived: true, archivedAt: Date.now() })
          resolve()
        } catch (error) {
          logger.error('Archive set error:', error)
          reject(error)
        }
      } else {
        reject(new Error('Program not found'))
      }
    }, { onlyOnce: true }, (error) => {
      logger.error('Archive read error:', error)
      reject(error)
    })
  })
}

// Restore an archived program
export const restoreProgram = async (sport, programId) => {
  const programRef = ref(database, `programs/${sport}/${programId}`)
  return new Promise((resolve, reject) => {
    onValue(programRef, async (snapshot) => {
      const data = snapshot.val()
      if (data) {
        const { isArchived, archivedAt, ...rest } = data
        await set(programRef, rest)
        resolve()
      } else {
        reject(new Error('Program not found'))
      }
    }, { onlyOnce: true })
  })
}

// Subscribe to archived programs
export const subscribeToArchivedPrograms = (sport, callback) => {
  const sportRef = ref(database, `programs/${sport}`)
  const unsubscribe = onValue(sportRef, (snapshot) => {
    const data = snapshot.val()
    const programs = data ? Object.values(data).filter(p => p.isArchived) : []
    callback(programs)
  }, (error) => {
    logger.error('Firebase archived programs error:', error)
    callback([])
  })
  return unsubscribe
}

// Mentions tracking for programs
export const addMention = async (sport, programId, mentionData) => {
  const mentionsRef = ref(database, `mentions/${sport}/${programId}`)
  const newRef = push(mentionsRef)
  await set(newRef, { ...mentionData, id: newRef.key })
  return newRef.key
}

export const subscribeToMentions = (sport, programId, callback) => {
  const mentionsRef = ref(database, `mentions/${sport}/${programId}`)
  return onValue(mentionsRef, (snapshot) => {
    const data = snapshot.val()
    const mentions = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : []
    callback(mentions)
  }, (error) => {
    logger.error('Firebase mentions error:', error)
    callback([])
  })
}

export const deleteMention = async (sport, programId, mentionId) => {
  const mentionRef = ref(database, `mentions/${sport}/${programId}/${mentionId}`)
  await remove(mentionRef)
}

// Event to program linking
export const linkEventToPrograms = async (eventId, programIds) => {
  const eventRef = ref(database, `events/${eventId}`)
  return new Promise((resolve, reject) => {
    onValue(eventRef, async (snapshot) => {
      const data = snapshot.val()
      if (data) {
        await set(eventRef, { ...data, linkedPrograms: programIds })
        resolve()
      } else {
        reject(new Error('Event not found'))
      }
    }, { onlyOnce: true })
  })
}

// Get events linked to a specific program
export const subscribeToLinkedEvents = (programId, callback) => {
  const eventsRef = ref(database, 'events')
  return onValue(eventsRef, (snapshot) => {
    const data = snapshot.val()
    const events = data ? Object.values(data).filter(e =>
      e.linkedPrograms && e.linkedPrograms.includes(programId)
    ) : []
    callback(events)
  }, (error) => {
    logger.error('Firebase linked events error:', error)
    callback([])
  })
}

// Target Programs (recruitment pipeline)
export const addTargetProgram = async (sport, targetData) => {
  const targetsRef = ref(database, `targetPrograms/${sport}`)
  const newRef = push(targetsRef)
  await set(newRef, { ...targetData, id: newRef.key })
  return newRef.key
}

export const subscribeToTargetPrograms = (sport, callback) => {
  const targetsRef = ref(database, `targetPrograms/${sport}`)
  return onValue(targetsRef, (snapshot) => {
    const data = snapshot.val()
    const targets = data ? Object.values(data).sort((a, b) => {
      // Sort by status order (active pipeline stages first)
      const statusOrder = {
        negotiating: 0,
        proposal_sent: 1,
        in_discussion: 2,
        contacted: 3,
        identified: 4,
        signed: 5,
        lost: 6
      }
      const statusDiff = (statusOrder[a.status] || 4) - (statusOrder[b.status] || 4)
      if (statusDiff !== 0) return statusDiff
      // Then by priority (high first)
      const priorityOrder = { high: 0, medium: 1, low: 2 }
      const priorityDiff = (priorityOrder[a.priority] || 1) - (priorityOrder[b.priority] || 1)
      if (priorityDiff !== 0) return priorityDiff
      // Then by timestamp (newest first)
      return (b.timestamp || 0) - (a.timestamp || 0)
    }) : []
    callback(targets)
  }, (error) => {
    logger.error('Firebase target programs error:', error)
    callback([])
  })
}

export const editTargetProgram = async (sport, targetData) => {
  const targetRef = ref(database, `targetPrograms/${sport}/${targetData.id}`)
  await set(targetRef, { ...targetData, updatedAt: Date.now() })
}

export const deleteTargetProgram = async (sport, targetId) => {
  const targetRef = ref(database, `targetPrograms/${sport}/${targetId}`)
  await remove(targetRef)
}

// Target program notes (activity tracking)
export const addTargetNote = async (sport, targetId, noteData) => {
  const notesRef = ref(database, `targetNotes/${sport}/${targetId}`)
  const newRef = push(notesRef)
  await set(newRef, { ...noteData, id: newRef.key })
  return newRef.key
}

export const subscribeToTargetNotes = (sport, targetId, callback) => {
  const notesRef = ref(database, `targetNotes/${sport}/${targetId}`)
  return onValue(notesRef, (snapshot) => {
    const data = snapshot.val()
    const notes = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : []
    callback(notes)
  }, (error) => {
    logger.error('Firebase target notes error:', error)
    callback([])
  })
}

export const deleteTargetNote = async (sport, targetId, noteId) => {
  const noteRef = ref(database, `targetNotes/${sport}/${targetId}/${noteId}`)
  await remove(noteRef)
}

// Target ranking metrics tracking (Ranking history over time)
export const addTargetRankingMetric = async (sport, targetId, metricData) => {
  const metricsRef = ref(database, `targetRankingMetrics/${sport}/${targetId}`)
  const newRef = push(metricsRef)
  await set(newRef, { ...metricData, id: newRef.key })
  return newRef.key
}

export const subscribeToTargetRankingMetrics = (sport, targetId, callback) => {
  const metricsRef = ref(database, `targetRankingMetrics/${sport}/${targetId}`)
  return onValue(metricsRef, (snapshot) => {
    const data = snapshot.val()
    const metrics = data ? Object.values(data).sort((a, b) => (a.date || '').localeCompare(b.date || '')) : []
    callback(metrics)
  }, (error) => {
    logger.error('Firebase target ranking metrics error:', error)
    callback([])
  })
}

export const deleteTargetRankingMetric = async (sport, targetId, metricId) => {
  const metricRef = ref(database, `targetRankingMetrics/${sport}/${targetId}/${metricId}`)
  await remove(metricRef)
}

// Contract details (private, auth-gated)
export const subscribeToContractDetails = (sport, programId, callback) => {
  const contractRef = ref(database, `contractDetails/${sport}/${programId}`)
  return onValue(contractRef, (snapshot) => {
    const data = snapshot.val()
    callback(data || null)
  }, (error) => {
    logger.error('Firebase contract details error:', error)
    callback(null)
  })
}

export const updateContractDetails = async (sport, programId, details, userEmail) => {
  const contractRef = ref(database, `contractDetails/${sport}/${programId}`)
  await set(contractRef, {
    ...details,
    lastUpdated: Date.now(),
    updatedBy: userEmail
  })
}

// Contract audit history
export const addContractHistory = async (sport, programId, action, userEmail, details = {}) => {
  const historyRef = ref(database, `contractHistory/${sport}/${programId}`)
  const newRef = push(historyRef)
  await set(newRef, {
    id: newRef.key,
    action,
    userEmail,
    timestamp: Date.now(),
    details
  })
}

export const subscribeToContractHistory = (sport, programId, callback) => {
  const historyRef = ref(database, `contractHistory/${sport}/${programId}`)
  return onValue(historyRef, (snapshot) => {
    const data = snapshot.val()
    const history = data ? Object.values(data).sort((a, b) => b.timestamp - a.timestamp) : []
    callback(history)
  }, (error) => {
    logger.error('Firebase contract history error:', error)
    callback([])
  })
}

// Subscribe to all contract details for a sport (for dashboard and map layer)
export const subscribeToAllContractDetails = (sport, callback) => {
  const contractRef = ref(database, `contractDetails/${sport}`)
  return onValue(contractRef, (snapshot) => {
    const data = snapshot.val()
    callback(data || {})
  }, (error) => {
    logger.error('Firebase all contract details error:', error)
    callback({})
  })
}

// Competitor Events CRUD
export const subscribeToCompetitorEvents = (callback) => {
  const eventsRef = ref(database, 'competitorEvents')
  return onValue(eventsRef, (snapshot) => {
    const data = snapshot.val()
    const events = data ? Object.values(data).sort((a, b) => {
      // Sort by date ascending (upcoming first)
      return new Date(a.date) - new Date(b.date)
    }) : []
    callback(events)
  }, (error) => {
    logger.error('Firebase competitor events error:', error)
    callback([])
  })
}

export const addCompetitorEvent = async (eventData) => {
  const eventsRef = ref(database, 'competitorEvents')
  const newRef = push(eventsRef)
  await set(newRef, {
    ...eventData,
    id: newRef.key,
    addedAt: Date.now()
  })
  return newRef.key
}

export const updateCompetitorEvent = async (eventId, eventData) => {
  const eventRef = ref(database, `competitorEvents/${eventId}`)
  await set(eventRef, {
    ...eventData,
    id: eventId,
    updatedAt: Date.now()
  })
}

export const deleteCompetitorEvent = async (eventId) => {
  const eventRef = ref(database, `competitorEvents/${eventId}`)
  await remove(eventRef)
}

// Create a pre-delete backup snapshot for a program
export const createProgramBackup = async (sport, programId, userEmail) => {
  const programRef = ref(database, `programs/${sport}/${programId}`)
  const backupRef = ref(database, `programBackups/${sport}/${programId}`)

  return new Promise((resolve, reject) => {
    onValue(programRef, async (snapshot) => {
      const data = snapshot.val()
      if (data) {
        const backupEntry = push(backupRef)
        await set(backupEntry, {
          id: backupEntry.key,
          programData: data,
          backedUpAt: Date.now(),
          backedUpBy: userEmail,
          reason: 'pre-delete'
        })
        resolve(backupEntry.key)
      } else {
        reject(new Error('Program not found'))
      }
    }, { onlyOnce: true })
  })
}

// Get program backup history
export const subscribeToProgramBackups = (sport, programId, callback) => {
  const backupRef = ref(database, `programBackups/${sport}/${programId}`)
  return onValue(backupRef, (snapshot) => {
    const data = snapshot.val()
    const backups = data ? Object.values(data).sort((a, b) => b.backedUpAt - a.backedUpAt) : []
    callback(backups)
  }, (error) => {
    logger.error('Firebase program backups error:', error)
    callback([])
  })
}

// Restore a program from backup
export const restoreProgramFromBackup = async (sport, backupId, programId) => {
  const backupRef = ref(database, `programBackups/${sport}/${programId}/${backupId}`)

  return new Promise((resolve, reject) => {
    onValue(backupRef, async (snapshot) => {
      const backup = snapshot.val()
      if (backup && backup.programData) {
        const programRef = ref(database, `programs/${sport}/${programId}`)
        await set(programRef, {
          ...backup.programData,
          restoredAt: Date.now(),
          restoredFromBackup: backupId
        })
        resolve()
      } else {
        reject(new Error('Backup not found'))
      }
    }, { onlyOnce: true })
  })
}

// Backup PIN functions
export const getBackupPin = (callback) => {
  const pinRef = ref(database, 'settings/backupPin')
  return onValue(pinRef, (snapshot) => {
    const pin = snapshot.val()
    callback(pin || null) // null if no PIN configured — caller must handle
  }, { onlyOnce: true })
}

export const setBackupPin = async (newPin) => {
  const pinRef = ref(database, 'settings/backupPin')
  await set(pinRef, newPin)
}

// Target Action Items
export const addTargetActionItem = async (sport, targetId, itemData) => {
  const itemsRef = ref(database, `targetActionItems/${sport}/${targetId}`)
  const newRef = push(itemsRef)
  await set(newRef, { ...itemData, id: newRef.key })
  return newRef.key
}

export const subscribeToTargetActionItems = (sport, targetId, callback, onError) => {
  const itemsRef = ref(database, `targetActionItems/${sport}/${targetId}`)
  return onValue(itemsRef, (snapshot) => {
    const data = snapshot.val()
    const items = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : []
    callback(items)
  }, (error) => {
    logger.error('Firebase target action items error:', error)
    callback([])
    if (onError) onError(error)
  })
}

export const deleteTargetActionItem = async (sport, targetId, itemId) => {
  const itemRef = ref(database, `targetActionItems/${sport}/${targetId}/${itemId}`)
  await remove(itemRef)
}

export const updateTargetActionItemStatus = async (sport, targetId, itemId, done) => {
  const itemRef = ref(database, `targetActionItems/${sport}/${targetId}/${itemId}`)
  await update(itemRef, { done, completedAt: done ? Date.now() : null })
}

// Program Action Items — stored under targetActionItems/program-{sport}/ to reuse existing rules
export const addProgramActionItem = async (sport, programId, itemData) => {
  const itemsRef = ref(database, `targetActionItems/program-${sport}/${programId}`)
  const newRef = push(itemsRef)
  await set(newRef, { ...itemData, id: newRef.key })
  return newRef.key
}

export const subscribeToProgramActionItems = (sport, programId, callback, onError) => {
  const itemsRef = ref(database, `targetActionItems/program-${sport}/${programId}`)
  return onValue(itemsRef, (snapshot) => {
    const data = snapshot.val()
    const items = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : []
    callback(items)
  }, (error) => {
    logger.error('Firebase program action items error:', error)
    callback([])
    if (onError) onError(error)
  })
}

export const deleteProgramActionItem = async (sport, programId, itemId) => {
  const itemRef = ref(database, `targetActionItems/program-${sport}/${programId}/${itemId}`)
  await remove(itemRef)
}

export const updateProgramActionItemStatus = async (sport, programId, itemId, done) => {
  const itemRef = ref(database, `targetActionItems/program-${sport}/${programId}/${itemId}`)
  await update(itemRef, { done, completedAt: done ? Date.now() : null })
}

export const updateTargetActionItem = async (sport, targetId, itemId, updates) => {
  const itemRef = ref(database, `targetActionItems/${sport}/${targetId}/${itemId}`)
  await update(itemRef, updates)
}

// User Notifications (in-app inbox)
export const addUserNotification = async (email, notifData) => {
  const key = sanitizeEmailForKey(email)
  const notifRef = ref(database, `userNotifications/${key}`)
  const newRef = push(notifRef)
  await set(newRef, { ...notifData, id: newRef.key, read: false })
  return newRef.key
}

export const subscribeToUserNotifications = (email, callback) => {
  const key = sanitizeEmailForKey(email)
  const notifRef = ref(database, `userNotifications/${key}`)
  return onValue(notifRef, (snapshot) => {
    const data = snapshot.val()
    const notifs = data ? Object.values(data).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : []
    callback(notifs)
  }, (error) => {
    logger.error('Firebase user notifications error:', error)
    callback([])
  })
}

export const markNotificationRead = async (email, notifId) => {
  const key = sanitizeEmailForKey(email)
  const notifRef = ref(database, `userNotifications/${key}/${notifId}`)
  await update(notifRef, { read: true })
}

export const markAllNotificationsRead = async (email, notifIds) => {
  const key = sanitizeEmailForKey(email)
  const updates = {}
  notifIds.forEach(id => { updates[`userNotifications/${key}/${id}/read`] = true })
  const dbRef = ref(database)
  await update(dbRef, updates)
}

// Basketball tier migration (admin, basketball only)
// Known automatic mappings — schools with no tier still require a manual choice
const BASKETBALL_TIER_AUTO_MAP = { Gold: 'Stripes', Silver: 'Regional', Bronze: 'Regional' }
const BASKETBALL_NEW_TIERS = ['S-Tier', 'Stripes', 'Regional']

// Returns the specific tier override for a school by name+gender, or:
//   null      → exclude from migration (not a Select school)
//   undefined → use the auto-map (no override)
function getBasketballSchoolOverride(name, gender) {
  if (!name) return undefined
  const n = name.toLowerCase()
  const g = (gender || 'Boys').toLowerCase()

  // Not Select — exclude from migration (belt+suspenders alongside isSelect===false)
  if (n.includes('pace') && (n.includes('monsignor') || n.includes('pace high'))) return null
  if (n.includes('brewster')) return null
  if (n.includes("st. joe") || n.includes("st joe") || n.includes('metuchen')) return null

  // S-Tier by name
  if (n.includes('prolific')) return 'S-Tier'
  if (n.includes('spire') && !n.includes('international') && g === 'boys') return 'S-Tier'
  if (n.includes('columbus')) return 'S-Tier'
  if (n.includes('dme')) return 'S-Tier'          // both boys and girls DME
  if (n.includes('sunrise christian')) return 'S-Tier'

  // Blank schools with known regional mapping
  if (n.includes('spalding')) return 'Regional'
  if ((n.includes('spire') && n.includes('international')) || (n.includes('spire') && g === 'girls')) return 'Regional'
  if (n.includes('st francis') || n.includes('st. francis')) return 'Regional'

  // Blank school with Stripes mapping
  if (n.includes('academy of central florida') || n.includes('central florida')) return 'Stripes'

  return undefined // use auto-map
}

// Returns records that need attention: auto-mapped ones pre-filled, others left blank.
// Active programs only (isArchived !== true). Targets included as-is (no archive flag).
// Non-Select programs (isSelect===false) are excluded.
export const getBasketballTierMigrationPreview = async () => {
  const { get } = await import('firebase/database')
  const [progSnap, targSnap] = await Promise.all([
    get(ref(database, 'programs/basketball')),
    get(ref(database, 'targetPrograms/basketball')),
  ])

  const records = []
  let archivedExcluded = 0

  // useOverrides: true for programs (name-based S-Tier/exclusion rules apply)
  //               false for targets (auto-map only — overrides were decided for programs)
  const scan = (snap, kind, fbPath, useOverrides) => {
    if (!snap.exists()) return
    for (const [id, record] of Object.entries(snap.val())) {
      if (record.isArchived) { archivedExcluded++; continue }
      if (record.isSelect === false) continue // not a Select program
      const currentTier = record.level || ''
      if (BASKETBALL_NEW_TIERS.includes(currentTier)) continue // already migrated
      let suggestedTier
      if (useOverrides) {
        const override = getBasketballSchoolOverride(record.name, record.gender)
        if (override === null) continue // explicitly non-Select (programs only)
        suggestedTier = override !== undefined ? override : (BASKETBALL_TIER_AUTO_MAP[currentTier] || '')
      } else {
        suggestedTier = BASKETBALL_TIER_AUTO_MAP[currentTier] || ''
      }
      records.push({
        id,
        name: record.name || id,
        gender: record.gender || '',
        city: record.city || '',
        state: record.state || '',
        kind,
        fbPath,
        currentTier,
        suggestedTier,
      })
    }
  }

  scan(progSnap, 'program', 'programs/basketball', true)
  scan(targSnap, 'target', 'targetPrograms/basketball', false)
  return { records, archivedExcluded }
}

// assignments: { '<fbPath>/<id>': newTier } — only records with a non-empty tier
export const executeBasketballTierMigration = async (assignments) => {
  const updates = {}
  for (const [path, tier] of Object.entries(assignments)) {
    if (tier && BASKETBALL_NEW_TIERS.includes(tier)) {
      updates[`${path}/level`] = tier
    }
  }
  if (Object.keys(updates).length > 0) {
    const dbRef = ref(database)
    await update(dbRef, updates)
  }
  return Object.keys(updates).length
}

// ── 3SSB Team Import ──────────────────────────────────────────────────────────

// Returns { toAdd: [{name, gender, logo}], existing: [{name, gender}] }
// Compares SSB3_TEAMS against programs/3ssb in Firebase (match: name + gender, case-insensitive).
export const get3SSBImportPreview = async () => {
  const { SSB3_TEAMS } = await import('./data/ssb3Teams')
  const snap = await get(ref(database, 'programs/3ssb'))
  const existing = snap.exists()
    ? Object.values(snap.val()).map(p => ({ name: (p.name || '').toLowerCase(), gender: (p.gender || '').toLowerCase() }))
    : []

  const toAdd = []
  const alreadyExist = []
  for (const team of SSB3_TEAMS) {
    const dup = existing.find(e => e.name === team.name.toLowerCase() && e.gender === team.gender.toLowerCase())
    if (dup) {
      alreadyExist.push(team)
    } else {
      toAdd.push(team)
    }
  }
  return { toAdd, existing: alreadyExist }
}

// Writes toAdd entries to programs/3ssb. Each gets a push-key id.
export const execute3SSBImport = async (teams) => {
  const programsRef = ref(database, 'programs/3ssb')
  const updates = {}
  for (const team of teams) {
    const newRef = push(programsRef)
    updates[`programs/3ssb/${newRef.key}`] = {
      id: newRef.key,
      name: team.name,
      gender: team.gender,
      logo: team.logo,
      sport: '3ssb',
    }
  }
  if (Object.keys(updates).length > 0) {
    await update(ref(database), updates)
  }
  return Object.keys(updates).length
}

// ── Program Assets (lazy-loaded heavy fields) ─────────────────────────────────
// Stores gallery, brandGuide, brandGuideName separately from the main programs/
// record so the initial map load only downloads lightweight listing data.

// Read the asset record for one program (called on DetailPanel open).
export const getProgramAssets = async (sport, programId) => {
  const snap = await get(ref(database, `programAssets/${sport}/${programId}`))
  return snap.exists() ? snap.val() : {}
}

// Write asset fields for one program (called by AddProgramForm on save/edit).
export const setProgramAssets = async (sport, programId, assets) => {
  const assetsRef = ref(database, `programAssets/${sport}/${programId}`)
  await set(assetsRef, assets)
}

// ── Asset Migration ───────────────────────────────────────────────────────────
// Moves gallery/brandGuide/brandGuideName out of programs/ into programAssets/
// in a single atomic Firebase update so there is no inconsistent intermediate state.
export const previewAssetMigration = async () => {
  const sports = ['basketball', 'football', '3ssb']
  const results = {}
  for (const sport of sports) {
    const snap = await get(ref(database, `programs/${sport}`))
    if (!snap.exists()) { results[sport] = 0; continue }
    const programs = Object.values(snap.val())
    const needsMigration = programs.filter(p =>
      (p.gallery && (Array.isArray(p.gallery) ? p.gallery.length > 0 : Object.keys(p.gallery).length > 0)) ||
      (p.brandGuide && p.brandGuide.length > 0)
    )
    results[sport] = needsMigration.length
  }
  return results
}

export const executeAssetMigration = async (progressCallback) => {
  const sports = ['basketball', 'football', '3ssb']
  let totalMigrated = 0
  const errors = []

  for (const sport of sports) {
    const snap = await get(ref(database, `programs/${sport}`))
    if (!snap.exists()) continue

    const toMigrate = Object.entries(snap.val()).filter(([, p]) =>
      (p.gallery && (Array.isArray(p.gallery) ? p.gallery.length > 0 : Object.keys(p.gallery).length > 0)) ||
      (p.brandGuide && p.brandGuide.length > 0)
    )

    if (toMigrate.length === 0) continue

    const updates = {}
    for (const [id, p] of toMigrate) {
      // Copy assets to new path; null them out in programs/ (single atomic update)
      if (p.gallery !== undefined) updates[`programAssets/${sport}/${id}/gallery`] = p.gallery
      if (p.brandGuide !== undefined) updates[`programAssets/${sport}/${id}/brandGuide`] = p.brandGuide
      if (p.brandGuideName !== undefined) updates[`programAssets/${sport}/${id}/brandGuideName`] = p.brandGuideName
      updates[`programs/${sport}/${id}/gallery`] = null
      updates[`programs/${sport}/${id}/brandGuide`] = null
      updates[`programs/${sport}/${id}/brandGuideName`] = null
    }

    try {
      await update(ref(database), updates)
      totalMigrated += toMigrate.length
      progressCallback && progressCallback(sport, toMigrate.length)
    } catch (err) {
      errors.push(`${sport}: ${err.message}`)
    }
  }

  if (errors.length > 0) throw new Error(errors.join('; '))
  return totalMigrated
}

export { database, auth, sanitizeEmailForKey }
