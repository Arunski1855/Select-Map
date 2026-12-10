import { getDatabase, ref, get } from 'firebase/database'
import { PIPELINE_STATUSES, PRIORITIES } from '../constants'

const toCsv = (headers, rows) => {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [headers, ...rows].map(r => r.map(escape).join(',')).join('\n')
}

const downloadCsv = (csv, filename) => {
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const today = () => new Date().toISOString().split('T')[0]

/**
 * Export basketball target programs as CSV.
 * @param {Array} targets - Array of target program objects (already loaded in state)
 */
export const exportTargetsCSV = (targets, sport = 'basketball') => {
  const statusLabel = (id) => PIPELINE_STATUSES.find(s => s.id === id)?.label || id || ''
  const priorityLabel = (id) => PRIORITIES.find(p => p.id === id)?.label || id || ''

  const headers = [
    'Name', 'Gender', 'City', 'State', 'Region',
    'Priority', 'Pipeline Status', 'Target Sign Date',
    'Head Coach', 'Contact Email', 'Contact Phone',
    'Conference', 'Ranking', 'Level',
    'Current Competition', 'Competition Details',
    'Strengths / Why Target', 'Notes',
    'Top Prospects', 'Twitter', 'Instagram', 'Website',
    'Added By', 'Added Date'
  ]

  const rows = targets.map(t => [
    t.name || '',
    t.gender || 'Boys',
    t.city || '',
    t.state || '',
    t.region || '',
    priorityLabel(t.priority),
    statusLabel(t.status),
    t.targetSignDate || '',
    t.headCoach || '',
    t.contactEmail || '',
    t.contactPhone || '',
    t.conference || '',
    t.ranking || '',
    t.level || '',
    t.competition || '',
    t.competitionDetails || '',
    t.strengths || '',
    t.notes || '',
    t.topProspects || '',
    t.twitter || '',
    t.instagram || '',
    t.website || '',
    t.addedBy || '',
    t.timestamp ? new Date(t.timestamp).toLocaleDateString('en-US') : ''
  ])

  downloadCsv(toCsv(headers, rows), `adi-select-${sport}-targets-${today()}.csv`)
}

/**
 * Export basketball renewals (programs with expiring contracts) as CSV.
 * Fetches both programs and contract details directly from Firebase.
 */
export const exportRenewalsCSV = async (sport = 'basketball') => {
  const database = getDatabase()
  const renewalYear = new Date().getFullYear() + 1

  // Fetch basketball programs and contracts in parallel
  const [programsSnap, contractsSnap] = await Promise.all([
    get(ref(database, `programs/${sport}`)),
    get(ref(database, `contractDetails/${sport}`))
  ])

  const programs = programsSnap.exists() ? Object.values(programsSnap.val()) : []
  const allContracts = contractsSnap.exists() ? contractsSnap.val() : {}

  const isExpiring = (contract) => {
    if (!contract) return false
    if (contract[`contractExpiring${renewalYear}`]) return true
    const years = contract.term?.match(/\b(20\d{2})\b/g)?.map(Number) || []
    const termEndYear = years.length > 0 ? Math.max(...years) : null
    return termEndYear === renewalYear
  }

  const expiringPrograms = programs.filter(p => isExpiring(allContracts[p.id]))

  const headers = [
    'Program Name', 'Gender', 'City', 'State', 'Region', 'Level',
    'Head Coach', 'Contact Email', 'Contact Phone',
    'Contract Term', 'Travel Stipend', 'Product Allotment',
    'Incentive Structure', 'Contract Status', 'Last Updated',
    'TCA Store URL', 'Website', 'Instagram', 'Twitter'
  ]

  const rows = expiringPrograms.map(p => {
    const c = allContracts[p.id] || {}
    return [
      p.name || '',
      p.gender || 'Boys',
      p.city || '',
      p.state || '',
      p.region || '',
      p.level || '',
      p.headCoach || '',
      p.contactEmail || '',
      p.contactPhone || '',
      c.term || '',
      c.travelStipend || '',
      c.productAllotment || '',
      c.incentiveStructure || '',
      `Expiring ${renewalYear}`,
      c.lastUpdated ? new Date(c.lastUpdated).toLocaleDateString('en-US') : '',
      p.tcaStoreUrl || '',
      p.website || '',
      p.instagram || '',
      p.twitter || ''
    ]
  })

  if (rows.length === 0) {
    // Still download an empty CSV so the user knows the query ran
    downloadCsv(toCsv(headers, []), `adi-select-${sport}-renewals-${today()}.csv`)
    return 0
  }

  downloadCsv(toCsv(headers, rows), `adi-select-${sport}-renewals-${today()}.csv`)
  return rows.length
}
