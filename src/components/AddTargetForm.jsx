import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import './AddProgramForm.css'
import './AddTargetForm.css'
import './TargetDetailPanel.css'
import {
  US_STATES, CA_PROVINCES, REGION_LIST,
  PIPELINE_STATUSES, PRIORITIES, determineRegion,
  BASKETBALL_PROGRAM_LEVELS, FOOTBALL_PROGRAM_LEVELS
} from '../constants'
import { addTargetActionItem, addUserNotification, updateTargetActionItem } from '../firebase'
import { upload } from '@vercel/blob/client'
import ActionsTab from './ActionsTab'

const COMPETITION_OPTIONS = ['Nike', 'Under Armour', 'Jordan', 'New Balance', 'Puma', 'None/Unknown', 'Other']

const initialFormState = {
  name: '', city: '', state: '', region: '', gender: 'Boys',
  allSchoolLead: false,
  headCoach: '', contactEmail: '', contactPhone: '',
  twitter: '', instagram: '', website: '',
  conference: '', ranking: '', topProspects: '', level: '',
  status: 'identified', priority: 'medium', targetSignDate: '',
  competition: '', competitionDetails: '', strengths: '', notes: ''
}

function AddTargetForm({ isOpen, onClose, onAdd, onEdit, sport, editTarget, user, allowedUsers, isUserAllowed }) {
  const [formData, setFormData] = useState(initialFormState)
  const [logoPreview, setLogoPreview] = useState(null)
  const [logoData, setLogoData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeSection, setActiveSection] = useState('basic')
  const [pendingActions, setPendingActions] = useState([])

  const handlePendingChange = useCallback((items) => setPendingActions(items), [])

  // School lookup
  const [schoolQuery, setSchoolQuery] = useState('')
  const [schoolResults, setSchoolResults] = useState([])
  const [schoolSearching, setSchoolSearching] = useState(false)
  const [schoolConfirm, setSchoolConfirm] = useState(null)
  const [schoolNoResults, setSchoolNoResults] = useState(false)
  const schoolSearchTimer = useRef(null)

  const isEditMode = !!editTarget

  useEffect(() => {
    setPendingActions([])
    if (editTarget) {
      setFormData({
        name: editTarget.name || '',
        city: editTarget.city || '',
        state: editTarget.state || '',
        region: editTarget.region || '',
        gender: editTarget.gender || 'Boys',
        headCoach: editTarget.headCoach || '',
        contactEmail: editTarget.contactEmail || '',
        contactPhone: editTarget.contactPhone || '',
        twitter: editTarget.twitter || '',
        instagram: editTarget.instagram || '',
        website: editTarget.website || '',
        conference: editTarget.conference || '',
        ranking: editTarget.ranking || '',
        topProspects: editTarget.topProspects || '',
        level: editTarget.level || '',
        allSchoolLead: editTarget.allSchoolLead || false,
        status: editTarget.status || 'identified',
        priority: editTarget.priority || 'medium',
        targetSignDate: editTarget.targetSignDate || '',
        competition: editTarget.competition || '',
        competitionDetails: editTarget.competitionDetails || '',
        strengths: editTarget.strengths || '',
        notes: editTarget.notes || ''
      })
      setLogoPreview(editTarget.logo)
      setLogoData(editTarget.logo)
    } else {
      setFormData(initialFormState)
      setLogoPreview(null)
      setLogoData(null)
    }
    setActiveSection('basic')
    setSchoolQuery('')
    setSchoolResults([])
    setSchoolConfirm(null)
  }, [editTarget])

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleStateChange = (e) => {
    const state = e.target.value
    setFormData(prev => ({ ...prev, state, region: determineRegion(state) }))
  }

  const handleLogoUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Please upload an image file'); return }
    const reader = new FileReader()
    reader.onload = (ev) => { setLogoPreview(ev.target.result); setLogoData(ev.target.result) }
    reader.readAsDataURL(file)
    setError('')
  }

  // ── Address / URL lookup ──────────────────────────────────────────────────
  const [lookupMode, setLookupMode] = useState('name') // 'name' | 'address' | 'url'
  const [addressQuery, setAddressQuery] = useState('')
  const [addressSearching, setAddressSearching] = useState(false)
  const [addressResult, setAddressResult] = useState(null)
  const [addressError, setAddressError] = useState('')
  const addressTimer = useRef(null)

  // Parse city/state/zip directly from a typed US address string
  const parseAddressLocally = (addr) => {
    // Match "City, ST 12345" or "City, ST" at the end
    const m = addr.match(/,\s*([^,]+?),\s*([A-Za-z]{2})\s*(\d{5})?/)
    if (m) {
      const city = m[1].trim()
      const state = resolveState(m[2].trim().toUpperCase())
      return state ? { city, state } : null
    }
    return null
  }

  const searchByAddress = (addr) => {
    if (addressTimer.current) clearTimeout(addressTimer.current)
    setAddressError('')
    setAddressResult(null)
    if (!addr || addr.length < 8) return

    // Immediately parse city/state from the string so user always has a fallback
    const parsed = parseAddressLocally(addr)

    setAddressSearching(true)
    addressTimer.current = setTimeout(async () => {
      try {
        const q = encodeURIComponent(addr)
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=1&addressdetails=1&countrycodes=us,ca`,
          { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }
        ).then(r => r.json())

        let lat, lon, city, state
        if (geoRes?.[0]) {
          lat = geoRes[0].lat; lon = geoRes[0].lon
          const a = geoRes[0].address || {}
          city = a.city || a.town || a.village || a.hamlet || a.municipality || a.county || parsed?.city || ''
          state = resolveState(a.state || '') || parsed?.state || ''
        } else if (parsed) {
          // Geocoding failed for rural address — fall back to local parse + geocode city/state
          city = parsed.city; state = parsed.state
          const fallbackRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(`${city}, ${state}, USA`)}&limit=1`,
            { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }
          ).then(r => r.json()).catch(() => [])
          if (fallbackRes?.[0]) { lat = fallbackRes[0].lat; lon = fallbackRes[0].lon }
        } else {
          setAddressError('Could not parse this address. Try format: Street, City, ST 12345')
          setAddressSearching(false)
          return
        }

        // Search for schools near the resolved location
        let schoolName = ''
        if (lat && lon) {
          const nearby = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=school&limit=5&addressdetails=1&countrycodes=us,ca&viewbox=${parseFloat(lon)-0.05},${parseFloat(lat)+0.05},${parseFloat(lon)+0.05},${parseFloat(lat)-0.05}&bounded=1`,
            { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }
          ).then(r => r.json()).catch(() => [])
          if (nearby?.length > 0) schoolName = nearby[0].name || ''
        }

        setAddressResult({ name: schoolName, city, state, lat, lon, fromAddress: addr })
        if (!schoolName) {
          setAddressError(`School name not found near this address. City/state filled in — enter the school name manually.`)
        }
      } catch {
        if (parsed) {
          setAddressResult({ name: '', city: parsed.city, state: parsed.state, fromAddress: addr })
          setAddressError('Geocoding failed. City/state parsed from address — enter the school name manually.')
        } else {
          setAddressError('Could not look up this address. Check your connection and try again.')
        }
      } finally {
        setAddressSearching(false)
      }
    }, 700)
  }

  const applyAddress = () => {
    if (!addressResult) return
    setFormData(prev => ({
      ...prev,
      name: addressResult.name || prev.name,
      city: addressResult.city || prev.city,
      state: addressResult.state || prev.state,
      region: determineRegion(addressResult.state || prev.state),
    }))
    setAddressQuery('')
    setAddressResult(null)
    setAddressError('')
  }

  // ── URL / MaxPreps auto-fill ──────────────────────────────────────────────
  const [urlQuery, setUrlQuery] = useState('')
  const [urlSearching, setUrlSearching] = useState(false)
  const [urlResult, setUrlResult] = useState(null)
  const [urlError, setUrlError] = useState('')

  const slugToTitle = (slug) =>
    slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())

  const parseMaxPrepsUrl = (url) => {
    // https://www.maxpreps.com/[state-abbr]/[city-slug]/[school-slug]/
    // https://www.maxpreps.com/[state-abbr]/[city-slug]/[school-slug]-[sport]/
    const m = url.match(/maxpreps\.com\/([a-z]{2})\/([^/]+)\/([^/?#]+)/)
    if (!m) return null
    const stateAbbr = m[1].toUpperCase()
    const city = slugToTitle(m[2])
    const schoolSlug = m[3].replace(/-basketball$|-football$|-soccer$|-baseball$|-volleyball$|-softball$|-track$|-cross-country$|-wrestling$|-tennis$|-golf$|-lacrosse$|-swimming$|-gymnastics$/, '')
    const name = slugToTitle(schoolSlug)
    return { name, city, state: stateAbbr }
  }

  const fetchUrlInfo = async (rawUrl) => {
    setUrlError('')
    setUrlResult(null)
    if (!rawUrl || rawUrl.length < 10) return
    setUrlSearching(true)
    try {
      let url = rawUrl.trim()
      if (!url.startsWith('http')) url = 'https://' + url

      // MaxPreps: parse URL structure directly (no fetch needed)
      if (url.includes('maxpreps.com')) {
        const parsed = parseMaxPrepsUrl(url)
        if (parsed) {
          // Try to fetch the page for contact/coach info
          let extra = {}
          try {
            const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`
            const html = await fetch(proxyUrl).then(r => r.json()).then(d => d.contents || '')
            const coachM = html.match(/Head Coach[^>]*>([^<]{3,60})</)
            if (coachM) extra.headCoach = coachM[1].trim()
            const phoneM = html.match(/(\(\d{3}\)\s*\d{3}[-.\s]\d{4}|\d{3}[-.\s]\d{3}[-.\s]\d{4})/)
            if (phoneM) extra.contactPhone = phoneM[1].trim()
            const emailM = html.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
            if (emailM) extra.contactEmail = emailM[1].trim()
          } catch { /* proxy failed, still use URL-parsed data */ }
          setUrlResult({ ...parsed, ...extra, sourceUrl: url })
          return
        }
      }

      // Generic school site: fetch og:tags / title / contact clues
      const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`
      const html = await fetch(proxyUrl).then(r => r.json()).then(d => d.contents || '')
      if (!html) throw new Error('empty')

      const getTag = (prop) => {
        const m = html.match(new RegExp(`(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`))
          || html.match(new RegExp(`content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`))
        return m ? m[1].trim() : ''
      }
      const titleM = html.match(/<title[^>]*>([^<]+)<\/title>/)
      const name = getTag('og:title') || (titleM ? titleM[1].split('|')[0].split('-')[0].trim() : '')
      const description = getTag('og:description') || ''
      const cityStateM = (name + ' ' + description + ' ' + html).match(/([A-Z][a-z]+(?:\s[A-Z][a-z]+)*),\s*([A-Z]{2})\b/)
      const city = cityStateM ? cityStateM[1] : ''
      const state = cityStateM ? resolveState(cityStateM[2]) : ''
      const phoneM = html.match(/(\(\d{3}\)\s*\d{3}[-.\s]\d{4}|\d{3}[-.\s]\d{3}[-.\s]\d{4})/)
      const emailM = html.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
      const coachM = html.match(/(?:head coach|athletic director)[:\s]*([A-Z][a-z]+ [A-Z][a-z]+)/i)
      const websiteM = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/)

      if (!name && !city) {
        setUrlError('Could not extract info from this page. Try a MaxPreps URL or the school\'s official site.')
        return
      }

      setUrlResult({
        name, city, state,
        contactPhone: phoneM ? phoneM[1] : '',
        contactEmail: emailM ? emailM[1] : '',
        headCoach: coachM ? coachM[1] : '',
        website: websiteM ? websiteM[1] : url,
        sourceUrl: url,
      })
    } catch {
      setUrlError('Could not read this page. Try a MaxPreps URL — it works best.')
    } finally {
      setUrlSearching(false)
    }
  }

  const applyUrl = () => {
    if (!urlResult) return
    setFormData(prev => ({
      ...prev,
      name: urlResult.name || prev.name,
      city: urlResult.city || prev.city,
      state: urlResult.state || prev.state,
      region: determineRegion(urlResult.state || prev.state),
      headCoach: urlResult.headCoach || prev.headCoach,
      contactPhone: urlResult.contactPhone || prev.contactPhone,
      contactEmail: urlResult.contactEmail || prev.contactEmail,
      website: urlResult.website || prev.website,
    }))
    setUrlQuery('')
    setUrlResult(null)
    setUrlError('')
  }
  // ── School lookup (same logic as AddProgramForm) ──────────────────────────
  const parseStateHint = (query) => {
    const trimmed = query.trim()
    const commaState = trimmed.match(/,\s*([A-Za-z]{2,})\s*$/)
    if (commaState) {
      const hint = commaState[1].trim()
      const found = US_STATES.find(s => s.abbr.toLowerCase() === hint.toLowerCase() || s.name.toLowerCase() === hint.toLowerCase())
        || CA_PROVINCES.find(s => s.abbr.toLowerCase() === hint.toLowerCase() || s.name.toLowerCase() === hint.toLowerCase())
      if (found) return { name: trimmed.slice(0, commaState.index).trim(), stateHint: found.abbr, stateHintFull: found.name }
    }
    return { name: trimmed, stateHint: null, stateHintFull: null }
  }

  const resolveState = (stateStr) => {
    if (!stateStr) return ''
    const found = US_STATES.find(s => s.name === stateStr || s.abbr === stateStr)
    if (found) return found.abbr
    const ca = CA_PROVINCES.find(s => s.name === stateStr || s.abbr === stateStr)
    if (ca) return ca.abbr
    return stateStr
  }

  const searchSchool = (query) => {
    if (schoolSearchTimer.current) clearTimeout(schoolSearchTimer.current)
    setSchoolNoResults(false)
    if (!query || query.length < 3) { setSchoolResults([]); return }
    setSchoolSearching(true)
    schoolSearchTimer.current = setTimeout(async () => {
      try {
        const { name: schoolName, stateHint, stateHintFull } = parseStateHint(query)
        const photonQ = encodeURIComponent(schoolName + (stateHintFull ? `, ${stateHintFull}` : ''))
        const nominatimQ = encodeURIComponent(schoolName + (stateHint ? `, ${stateHint}, USA` : ''))

        const [photonRes, nominatimRes] = await Promise.allSettled([
          fetch(`https://photon.komoot.io/api/?q=${photonQ}&limit=8&lang=en`, { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }).then(r => r.json()),
          fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${nominatimQ}&limit=5&addressdetails=1&countrycodes=us,ca`, { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }).then(r => r.json()),
        ])

        const seen = new Set()
        const results = []

        if (photonRes.status === 'fulfilled' && photonRes.value?.features) {
          for (const f of photonRes.value.features) {
            const p = f.properties || {}
            const city = p.city || p.locality || p.town || p.village || p.county || ''
            const state = resolveState(p.state || p.state_code || '')
            if (stateHint && state && state !== stateHint) continue
            const name = p.name || schoolName
            const key = `${name}|${city}|${state}`
            if (seen.has(key)) continue
            seen.add(key)
            const [lon, lat] = f.geometry?.coordinates || []
            results.push({ name, city, state, lat: String(lat), lon: String(lon), display: `${name}, ${city}, ${state}` })
            if (results.length >= 6) break
          }
        }

        if (nominatimRes.status === 'fulfilled' && Array.isArray(nominatimRes.value)) {
          for (const r of nominatimRes.value) {
            const addr = r.address || {}
            const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || ''
            const state = resolveState(addr.state || '')
            if (stateHint && state && state !== stateHint) continue
            const name = r.name || r.display_name.split(',')[0].trim()
            const key = `${name}|${city}|${state}`
            if (seen.has(key)) continue
            seen.add(key)
            results.push({ name, city, state, lat: r.lat, lon: r.lon, display: r.display_name })
            if (results.length >= 8) break
          }
        }

        setSchoolResults(results)
        if (results.length === 0) setSchoolNoResults(true)
      } catch (err) {
        console.error('School search error:', err)
        setSchoolResults([])
        setSchoolNoResults(true)
      } finally {
        setSchoolSearching(false)
      }
    }, 500)
  }

  const confirmSchool = (school) => { setSchoolConfirm(school); setSchoolResults([]) }

  const applySchool = () => {
    if (!schoolConfirm) return
    setFormData(prev => ({
      ...prev,
      name: schoolConfirm.name,
      city: schoolConfirm.city,
      state: schoolConfirm.state,
      region: determineRegion(schoolConfirm.state),
    }))
    setSchoolConfirm(null)
    setSchoolQuery('')
  }
  // ──────────────────────────────────────────────────────────────────────────

  const getCoordinates = async (city, state) => {
    try {
      const isCanadian = CA_PROVINCES.some(p => p.abbr === state)
      const country = isCanadian ? 'Canada' : 'USA'
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(`${city}, ${state}, ${country}`)}&limit=1`,
        { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }
      )
      const data = await res.json()
      if (data?.[0]) return [parseFloat(data[0].lat), parseFloat(data[0].lon)]
      return null
    } catch { return null }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)
    if (!formData.name || !formData.city || !formData.state) {
      setError('Please fill in required fields (Name, City, State)')
      setIsLoading(false)
      return
    }
    try {
      const coordinates = await getCoordinates(formData.city, formData.state)

      const targetData = {
        ...formData,
        logo: logoData,
        coordinates
      }

      let savedId = editTarget?.id
      if (isEditMode) {
        await onEdit({ ...editTarget, ...targetData })
      } else {
        savedId = await onAdd(targetData)
        // Flush buffered action items now that we have a target ID
        if (savedId && pendingActions.length > 0 && user) {
          for (const action of pendingActions) {
            const { pendingAttachmentFiles, ...actionData } = action
            const itemId = await addTargetActionItem(sport, savedId, {
              ...actionData,
              targetName: formData.name,
              done: false
            }).catch(() => null)
            if (itemId) {
              // Upload any files that were attached in add mode
              if (pendingAttachmentFiles?.length > 0) {
                const idToken = await user.getIdToken().catch(() => null)
                if (idToken) {
                  const attachments = []
                  for (const file of pendingAttachmentFiles) {
                    try {
                      const blob = await upload(file.name, file, {
                        access: 'private',
                        handleUploadUrl: '/api/upload-attachment',
                        clientPayload: idToken,
                      })
                      attachments.push({ name: file.name, size: file.size, type: file.type, pathname: blob.pathname })
                    } catch (err) {
                      console.error('Attachment upload failed:', file.name, err)
                    }
                  }
                  if (attachments.length > 0) {
                    updateTargetActionItem(sport, savedId, itemId, { attachments }).catch(() => {})
                  }
                }
              }
              const hasAttachment = !!(pendingAttachmentFiles?.length > 0)
              for (const email of (action.taggedUsers || [])) {
                addUserNotification(email, {
                  type: 'action_item',
                  message: `${user.email} tagged you on an action item for ${formData.name}: "${action.text}"`,
                  targetId: savedId,
                  actionItemId: itemId,
                  sport,
                  targetName: formData.name,
                  fromUser: user.email,
                  hasAttachment,
                  timestamp: Date.now()
                }).catch(() => {})
                user.getIdToken().then(token => {
                  fetch('/api/send-notification', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({ toEmail: email, fromUser: user.email, actionText: action.text, targetName: formData.name, dueDate: action.dueDate || null, sport, hasAttachment })
                  }).catch(() => {})
                  fetch('/api/send-push', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({ toEmail: email, fromUser: user.email, actionText: action.text, targetName: formData.name, sport })
                  }).catch(() => {})
                }).catch(() => {})
              }
            }
          }
        }
      }

      // Reset form
      setFormData(initialFormState)
      setLogoPreview(null)
      setLogoData(null)
      setPendingActions([])
      onClose()
    } catch (err) {
      setError(err.message || 'An error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  const sections = [
    { id: 'basic', label: 'Info' },
    { id: 'contact', label: 'Contact' },
    { id: 'specs', label: 'Specs' },
    { id: 'pipeline', label: 'Pipeline' },
    { id: 'intel', label: 'Intel' },
    { id: 'actions', label: 'Actions' }
  ]

  const formContent = (
    <div className="modal-content target-form-content" onClick={e => e.stopPropagation()}>
      <button className="modal-close" onClick={onClose}>&times;</button>

      {/* Header banner */}
      <div className="target-form-banner">
        <div className="target-form-banner-eyebrow">Target Pipeline</div>
        <h2 className="target-form-banner-title">
          {isEditMode ? 'Edit Target' : 'Add Target'}
        </h2>
        {formData.name && (
          <div className="target-form-banner-name">{formData.name}</div>
        )}
      </div>

      {/* Section tabs */}
      <div className="form-section-tabs">
        {sections.map(s => (
          <button
            key={s.id}
            type="button"
            className={`form-section-tab${activeSection === s.id ? ' active' : ''}`}
            onClick={() => setActiveSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>

        {/* ── BASIC ── */}
        {activeSection === 'basic' && (
          <div className="form-section">

            {/* School lookup */}
            {!isEditMode && (
              <div className="school-lookup">
                <div className="school-lookup-mode-toggle">
                  <button type="button" className={`school-mode-btn${lookupMode === 'name' ? ' active' : ''}`}
                    onClick={() => { setLookupMode('name'); setAddressQuery(''); setAddressResult(null); setAddressError(''); setUrlQuery(''); setUrlResult(null); setUrlError('') }}>
                    By Name
                  </button>
                  <button type="button" className={`school-mode-btn${lookupMode === 'address' ? ' active' : ''}`}
                    onClick={() => { setLookupMode('address'); setSchoolQuery(''); setSchoolResults([]); setSchoolConfirm(null); setUrlQuery(''); setUrlResult(null); setUrlError('') }}>
                    By Address
                  </button>
                  <button type="button" className={`school-mode-btn${lookupMode === 'url' ? ' active' : ''}`}
                    onClick={() => { setLookupMode('url'); setSchoolQuery(''); setSchoolResults([]); setSchoolConfirm(null); setAddressQuery(''); setAddressResult(null); setAddressError('') }}>
                    By URL
                  </button>
                </div>

                {lookupMode === 'name' && (
                  <>
                    <div className="school-lookup-row">
                      <input
                        type="text"
                        className="school-lookup-input"
                        placeholder={sport === 'football' || sport === 'sterling' ? 'e.g. Duncanville, TX' : 'e.g. Oak Hill Academy, VA'}
                        value={schoolQuery}
                        onChange={e => { setSchoolQuery(e.target.value); searchSchool(e.target.value) }}
                      />
                      {schoolSearching && <span className="school-lookup-spinner" />}
                    </div>
                    {schoolNoResults && !schoolSearching && schoolQuery.length >= 3 && schoolResults.length === 0 && !schoolConfirm && (
                      <div className="school-no-results">No results — try a shorter name or city only</div>
                    )}
                    {schoolResults.length > 0 && (
                      <div className="school-lookup-results">
                        {schoolResults.map((r, i) => (
                          <button key={i} type="button" className="school-lookup-result" onClick={() => confirmSchool(r)}>
                            <span className="school-result-name">{r.name}</span>
                            <span className="school-result-location">{r.city}{r.state ? `, ${r.state}` : ''}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {schoolConfirm && (
                      <div className="school-confirm">
                        <span className="school-confirm-text">
                          Is this <strong>{schoolConfirm.name}</strong> in {schoolConfirm.city}, {schoolConfirm.state}?
                        </span>
                        <div className="school-confirm-actions">
                          <button type="button" className="school-confirm-yes" onClick={applySchool}>Yes, fill form</button>
                          <button type="button" className="school-confirm-no" onClick={() => setSchoolConfirm(null)}>No</button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {lookupMode === 'address' && (
                  <>
                    <div className="school-lookup-row">
                      <input
                        type="text"
                        className="school-lookup-input"
                        placeholder="e.g. 2635 Oak Hill Rd, Mouth of Wilson, VA 24363"
                        value={addressQuery}
                        onChange={e => { setAddressQuery(e.target.value); searchByAddress(e.target.value) }}
                      />
                      {addressSearching && <span className="school-lookup-spinner" />}
                    </div>
                    {addressError && <div className="school-no-results">{addressError}</div>}
                    {addressResult && (
                      <div className="school-confirm">
                        <span className="school-confirm-text">
                          {addressResult.name
                            ? <>Found <strong>{addressResult.name}</strong> in {addressResult.city}, {addressResult.state}</>
                            : <>City/state from address: <strong>{addressResult.city}, {addressResult.state}</strong> — enter school name manually after</>
                          }
                        </span>
                        <div className="school-confirm-actions">
                          <button type="button" className="school-confirm-yes" onClick={applyAddress}>
                            {addressResult.name ? 'Use this' : 'Fill city/state'}
                          </button>
                          <button type="button" className="school-confirm-no" onClick={() => { setAddressResult(null); setAddressQuery(''); setAddressError('') }}>Clear</button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {lookupMode === 'url' && (
                  <>
                    <div className="school-lookup-hint">Paste a MaxPreps page, school website, or any page with school info.</div>
                    <div className="school-lookup-row">
                      <input
                        type="url"
                        className="school-lookup-input"
                        placeholder="https://www.maxpreps.com/va/mouth-of-wilson/oak-hill-academy/"
                        value={urlQuery}
                        onChange={e => setUrlQuery(e.target.value)}
                        onBlur={e => fetchUrlInfo(e.target.value)}
                      />
                      {urlSearching && <span className="school-lookup-spinner" />}
                    </div>
                    {!urlSearching && urlQuery.length > 10 && !urlResult && !urlError && (
                      <button type="button" className="school-confirm-yes" style={{marginTop:8}} onClick={() => fetchUrlInfo(urlQuery)}>Look up</button>
                    )}
                    {urlError && <div className="school-no-results">{urlError}</div>}
                    {urlResult && (
                      <div className="school-confirm">
                        <div className="school-confirm-text">
                          <strong>{urlResult.name || '(name not found)'}</strong>
                          {urlResult.city && <> · {urlResult.city}{urlResult.state ? `, ${urlResult.state}` : ''}</>}
                          {urlResult.headCoach && <div style={{fontSize:'0.75rem',marginTop:3,opacity:0.7}}>Coach: {urlResult.headCoach}</div>}
                          {urlResult.contactPhone && <div style={{fontSize:'0.75rem',opacity:0.7}}>Phone: {urlResult.contactPhone}</div>}
                          {urlResult.contactEmail && <div style={{fontSize:'0.75rem',opacity:0.7}}>Email: {urlResult.contactEmail}</div>}
                        </div>
                        <div className="school-confirm-actions">
                          <button type="button" className="school-confirm-yes" onClick={applyUrl}>Fill form</button>
                          <button type="button" className="school-confirm-no" onClick={() => { setUrlResult(null); setUrlQuery(''); setUrlError('') }}>Clear</button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Gender toggle */}
            <div className="gender-selector">
              <button type="button" className={`gender-selector-btn${formData.gender === 'Boys' ? ' active' : ''}`} onClick={() => setFormData(p => ({ ...p, gender: 'Boys' }))}>Boys</button>
              <button type="button" className={`gender-selector-btn${formData.gender === 'Girls' ? ' active' : ''}`} onClick={() => setFormData(p => ({ ...p, gender: 'Girls' }))}>Girls</button>
            </div>

            {/* Logo */}
            <div className="form-group">
              <label>Program Logo</label>
              {logoPreview && (
                <div className="logo-preview"><img src={logoPreview} alt="logo" style={{ maxWidth: 72, maxHeight: 72, objectFit: 'contain' }} /></div>
              )}
              <input type="file" accept="image/*" onChange={handleLogoUpload} />
            </div>

            <div className="form-group">
              <label htmlFor="t-name">Program Name *</label>
              <input id="t-name" type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="e.g. Oak Hill Academy" />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="t-city">City *</label>
                <input id="t-city" type="text" name="city" value={formData.city} onChange={handleInputChange} placeholder="e.g. Mouth of Wilson" />
              </div>
              <div className="form-group">
                <label htmlFor="t-state">State *</label>
                <select id="t-state" name="state" value={formData.state} onChange={handleStateChange}>
                  <option value="">Select</option>
                  <optgroup label="US States">{US_STATES.map(s => <option key={s.abbr} value={s.abbr}>{s.name}</option>)}</optgroup>
                  <optgroup label="Canadian Provinces">{CA_PROVINCES.map(p => <option key={p.abbr} value={p.abbr}>{p.name}</option>)}</optgroup>
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      name="allSchoolLead"
                      checked={formData.allSchoolLead}
                      onChange={handleInputChange}
                    />
                    All-School Deal Lead
                  </label>
                  <span className="checkbox-hint">Not a Select school — may be serviced by us (e.g. Sarasota, Charlotte)</span>
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="t-region">Region</label>
                <select id="t-region" name="region" value={formData.region} onChange={handleInputChange}>
                  <option value="">Auto-detected</option>
                  {REGION_LIST.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="t-priority">Priority</label>
                <select id="t-priority" name="priority" value={formData.priority} onChange={handleInputChange}>
                  {PRIORITIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </div>
            </div>
          </div>
          )}

          {activeSection === 'contact' && (
            <div className="form-section">
              <div className="form-row">
                <div className="form-group">
                  <label>Head Coach</label>
                  <input
                    type="text"
                    name="headCoach"
                    value={formData.headCoach}
                    onChange={handleInputChange}
                    placeholder="e.g., Steve Smith"
                  />
                </div>
              </div>

              <div className="form-row two-col">
                <div className="form-group">
                  <label>Contact Email</label>
                  <input
                    type="email"
                    name="contactEmail"
                    value={formData.contactEmail}
                    onChange={handleInputChange}
                    placeholder="coach@school.edu"
                  />
                </div>
                <div className="form-group">
                  <label>Contact Phone</label>
                  <input
                    type="tel"
                    name="contactPhone"
                    value={formData.contactPhone}
                    onChange={handleInputChange}
                    placeholder="555-123-4567"
                  />
                </div>
              </div>

              <div className="form-row two-col">
                <div className="form-group">
                  <label>Twitter/X</label>
                  <input
                    type="text"
                    name="twitter"
                    value={formData.twitter}
                    onChange={handleInputChange}
                    placeholder="@handle"
                  />
                </div>
                <div className="form-group">
                  <label>Instagram</label>
                  <input
                    type="text"
                    name="instagram"
                    value={formData.instagram}
                    onChange={handleInputChange}
                    placeholder="@handle"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Website</label>
                  <input
                    type="url"
                    name="website"
                    value={formData.website}
                    onChange={handleInputChange}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'specs' && (
            <div className="form-section">
              <div className="form-row two-col">
                <div className="form-group">
                  <label>Conference</label>
                  <input
                    type="text"
                    name="conference"
                    value={formData.conference}
                    onChange={handleInputChange}
                    placeholder="e.g., NIBC"
                  />
                </div>
                <div className="form-group">
                  <label>Ranking</label>
                  <input
                    type="text"
                    name="ranking"
                    value={formData.ranking}
                    onChange={handleInputChange}
                    placeholder="e.g., #5 National"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Target Tier</label>
                  <select
                    name="level"
                    value={formData.level}
                    onChange={handleInputChange}
                  >
                    <option value="">Select Tier</option>
                    {(sport === 'football' ? FOOTBALL_PROGRAM_LEVELS : BASKETBALL_PROGRAM_LEVELS).map(lvl => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Top Prospects</label>
                  <textarea
                    name="topProspects"
                    value={formData.topProspects}
                    onChange={handleInputChange}
                    placeholder="List notable recruits or players..."
                    rows={3}
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'pipeline' && (
            <div className="form-section">
              <div className="form-row">
                <div className="form-group">
                  <label>Pipeline Status *</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    required
                  >
                    {PIPELINE_STATUSES.map(s => (
                      <option key={s.id} value={s.id}>{s.label} - {s.description}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Visual status pills */}
              <div className="target-status-pills">
                {PIPELINE_STATUSES.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    className={`target-status-pill${formData.status === s.id ? ' active' : ''}`}
                    onClick={() => setFormData(p => ({ ...p, status: s.id }))}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="form-row two-col">
                <div className="form-group">
                  <label>Priority</label>
                  <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleInputChange}
                  >
                    {PRIORITIES.map(p => (
                      <option key={p.id} value={p.id}>{p.label} - {p.description}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Target Sign Date</label>
                  <input
                    type="date"
                    name="targetSignDate"
                    value={formData.targetSignDate}
                    onChange={handleInputChange}
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'intel' && (
            <div className="form-section">
              <div className="form-row two-col">
                <div className="form-group">
                  <label>Current Competition</label>
                  <select
                    name="competition"
                    value={formData.competition}
                    onChange={handleInputChange}
                  >
                    <option value="">Select...</option>
                    {COMPETITION_OPTIONS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Competition Details</label>
                  <input
                    type="text"
                    name="competitionDetails"
                    value={formData.competitionDetails}
                    onChange={handleInputChange}
                    placeholder="Contract expires 2025, etc."
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Strengths / Why Target</label>
                  <textarea
                    name="strengths"
                    value={formData.strengths}
                    onChange={handleInputChange}
                    placeholder="Why is this program a good target?"
                    rows={3}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Notes</label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    placeholder="Any additional notes..."
                    rows={3}
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'actions' && (
            <ActionsTab
              targetId={editTarget?.id || null}
              sport={sport}
              targetName={formData.name || editTarget?.name}
              user={user}
              allowedUsers={allowedUsers}
              isUserAllowed={isUserAllowed}
              pendingItems={pendingActions}
              onPendingChange={handlePendingChange}
            />
          )}

          {error && <p className="error-message">{error}</p>}

          {activeSection !== 'actions' && (
            <div className="form-actions">
              <button type="button" className="cancel-btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="submit-btn" disabled={isLoading}>
                {isLoading ? 'Saving...' : (isEditMode ? 'Save Changes' : 'Add Target')}
              </button>
            </div>
          )}

          {activeSection === 'actions' && (
            <div className="form-actions">
              <button type="button" className="cancel-btn" onClick={onClose}>
                {pendingActions.length > 0 ? `Cancel (${pendingActions.length} unsaved)` : 'Cancel'}
              </button>
              {!isEditMode && (
                <button type="submit" className="submit-btn" disabled={isLoading}>
                  {isLoading ? 'Saving...' : `Save Target${pendingActions.length > 0 ? ` + ${pendingActions.length} Action${pendingActions.length > 1 ? 's' : ''}` : ''}`}
                </button>
              )}
            </div>
          )}
        </form>
    </div>
  )

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>{formContent}</div>,
    document.body
  )
}

export default AddTargetForm
