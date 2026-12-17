import { useState, useEffect, useRef } from 'react'
import { addRankingMetric } from '../firebase'
import './AddProgramForm.css'
import {
  US_STATES, CA_PROVINCES, BS_ISLANDS,
  REGION_LIST, PROGRAM_LEVELS, FOOTBALL_PROGRAM_LEVELS,
  GENDER_OPTIONS, TEAM_TYPE_OPTIONS, TEAM_COLORS,
  determineRegion
} from '../constants'

const initialFormState = {
  name: '',
  city: '',
  state: '',
  region: '',
  website: '',
  roster: '',
  headCoach: '',
  ranking: '',
  stateRanking: '',
  topProspects: '',
  conference: '',
  maxprepsUrl: '',
  tcaStoreUrl: '',
  adiCustomUrl: '',
  level: '',
  primaryColor: '',
  secondaryColor: '',
  contactEmail: '',
  contactPhone: '',
  twitter: '',
  instagram: '',
  gender: 'Boys',
  teamType: '',
  onboarding2026: false,
  isSelect: true
}

function AddProgramForm({ isOpen, onClose, onAdd, onEdit, sport, editProgram, user }) {
  const [formData, setFormData] = useState(initialFormState)
  const [logoPreview, setLogoPreview] = useState(null)
  const [logoData, setLogoData] = useState(null)
  const [gallery, setGallery] = useState([])
  const [brandGuide, setBrandGuide] = useState(null)
  const [brandGuideName, setBrandGuideName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [schoolSuggestions, setSchoolSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const nameSearchTimeout = useRef(null)

  const isEditMode = !!editProgram

  // Populate form when editing
  useEffect(() => {
    if (editProgram) {
      setFormData({
        name: editProgram.name || '',
        city: editProgram.city || '',
        state: editProgram.state || '',
        region: editProgram.region || '',
        website: editProgram.website || '',
        roster: editProgram.roster || '',
        headCoach: editProgram.headCoach || '',
        ranking: editProgram.ranking || '',
        stateRanking: editProgram.stateRanking || '',
        topProspects: editProgram.topProspects || '',
        conference: editProgram.conference || '',
        maxprepsUrl: editProgram.maxprepsUrl || '',
        tcaStoreUrl: editProgram.tcaStoreUrl || '',
        adiCustomUrl: editProgram.adiCustomUrl || '',
        level: editProgram.level || '',
        primaryColor: editProgram.primaryColor || '',
        secondaryColor: editProgram.secondaryColor || '',
        contactEmail: editProgram.contactEmail || '',
        contactPhone: editProgram.contactPhone || '',
        twitter: editProgram.twitter || '',
        instagram: editProgram.instagram || '',
        gender: editProgram.gender || 'Boys',
        teamType: editProgram.teamType || '',
        onboarding2026: editProgram.onboarding2026 || false,
        isSelect: editProgram.isSelect !== false
      })
      setLogoPreview(editProgram.logo)
      setLogoData(editProgram.logo)
      setGallery(editProgram.gallery || [])
      setBrandGuide(editProgram.brandGuide || null)
      setBrandGuideName(editProgram.brandGuideName || '')
    } else {
      setFormData(initialFormState)
      setLogoPreview(null)
      setLogoData(null)
      setGallery([])
      setBrandGuide(null)
      setBrandGuideName('')
    }
  }, [editProgram])

  // Placeholder examples based on sport
  const placeholders = sport === 'basketball'
    ? { name: 'e.g., Corona Centennial', city: 'e.g., Corona', coach: 'e.g., Jeff Kaufman' }
    : { name: 'e.g., Grimsley High School', city: 'e.g., Greensboro', coach: 'e.g., John Smith' }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleNameChange = (e) => {
    const value = e.target.value
    setFormData(prev => ({ ...prev, name: value }))
    if (nameSearchTimeout.current) clearTimeout(nameSearchTimeout.current)
    if (value.length < 3) {
      setSchoolSuggestions([])
      setShowSuggestions(false)
      return
    }
    nameSearchTimeout.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(value)}&limit=10&countrycodes=us,ca&addressdetails=1`
        )
        const data = await res.json()
        const suggestions = data
          .filter(r => r.name)
          .map(r => {
            const addr = r.address || {}
            const city = addr.city || addr.town || addr.village || addr.municipality || addr.county || ''
            const stateObj = US_STATES.find(s => s.name === addr.state)
            const stateAbbr = stateObj?.abbr || addr.state_code || ''
            return { name: r.name, city, stateAbbr }
          })
          .filter(s => s.city || s.stateAbbr)
        setSchoolSuggestions(suggestions)
        setShowSuggestions(suggestions.length > 0)
      } catch {
        // silent fail — user can still type manually
      }
    }, 400)
  }

  const handleSuggestionSelect = (s) => {
    setFormData(prev => ({
      ...prev,
      name: s.name,
      city: s.city || prev.city,
      state: s.stateAbbr || prev.state,
      region: s.stateAbbr ? determineRegion(s.stateAbbr) : prev.region
    }))
    setShowSuggestions(false)
    setSchoolSuggestions([])
  }

  const handleStateChange = (e) => {
    const state = e.target.value
    setFormData(prev => ({
      ...prev,
      state,
      region: determineRegion(state)
    }))
  }

  const handleLogoUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please upload an image file')
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        setLogoPreview(e.target.result)
        setLogoData(e.target.result)
      }
      reader.readAsDataURL(file)
      setError('')
    }
  }

  const handleGalleryUpload = (e) => {
    const files = Array.from(e.target.files)
    if (files.length + gallery.length > 10) {
      setError('Maximum 10 gallery images allowed')
      return
    }

    files.forEach(file => {
      if (!file.type.startsWith('image/')) return

      const reader = new FileReader()
      reader.onload = (e) => {
        setGallery(prev => [...prev, e.target.result])
      }
      reader.readAsDataURL(file)
    })
    setError('')
  }

  const removeGalleryImage = (index) => {
    setGallery(prev => prev.filter((_, i) => i !== index))
  }

  const handleBrandGuideUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.type !== 'application/pdf') {
        setError('Please upload a PDF file')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        setError('PDF must be under 10MB')
        return
      }
      const reader = new FileReader()
      reader.onload = (e) => {
        setBrandGuide(e.target.result)
        setBrandGuideName(file.name)
      }
      reader.readAsDataURL(file)
      setError('')
    }
  }

  const getCoordinates = async (city, state) => {
    try {
      // Check if state is a Canadian province
      const isCanadian = CA_PROVINCES.some(prov => prov.abbr === state)
      const bahamasIsland = BS_ISLANDS.find(isl => isl.abbr === state)
      const country = bahamasIsland ? 'Bahamas' : isCanadian ? 'Canada' : 'USA'
      const region = bahamasIsland ? bahamasIsland.name : state
      const query = encodeURIComponent(`${city}, ${region}, ${country}`)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`,
        { headers: { 'User-Agent': 'AdidasSelectMap/1.0' } }
      )
      const data = await response.json()

      if (data && data.length > 0) {
        return [parseFloat(data[0].lat), parseFloat(data[0].lon)]
      }
      return null
    } catch (err) {
      console.error('Geocoding error:', err)
      return null
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    // Validation
    if (!formData.name || !formData.city || !formData.state || !formData.region) {
      setError('Please fill in all required fields')
      return
    }
    if (!logoData) {
      setError('Please upload a logo')
      return
    }

    setIsLoading(true)

    try {
      // Get coordinates from city/state (or use existing if editing same location)
      let coordinates
      if (isEditMode && editProgram.city === formData.city && editProgram.state === formData.state) {
        coordinates = editProgram.coordinates
      } else {
        coordinates = await getCoordinates(formData.city, formData.state)
      }

      if (!coordinates) {
        setError('Could not find location. Please check city and state.')
        setIsLoading(false)
        return
      }

      const programData = {
        id: isEditMode ? editProgram.id : `program-${Date.now()}`,
        name: formData.name,
        city: formData.city,
        state: formData.state,
        region: formData.region,
        website: formData.website || '',
        roster: formData.roster || '',
        headCoach: formData.headCoach || '',
        ranking: formData.ranking || '',
        stateRanking: formData.stateRanking || '',
        topProspects: formData.topProspects || '',
        conference: formData.conference || '',
        maxprepsUrl: formData.maxprepsUrl || '',
        tcaStoreUrl: formData.tcaStoreUrl || '',
        adiCustomUrl: formData.adiCustomUrl || '',
        level: formData.level || '',
        primaryColor: formData.primaryColor || '',
        secondaryColor: formData.secondaryColor || '',
        contactEmail: formData.contactEmail || '',
        contactPhone: formData.contactPhone || '',
        twitter: formData.twitter || '',
        instagram: formData.instagram || '',
        gender: sport === 'football' ? 'Boys' : (formData.gender || 'Boys'),
        teamType: formData.name?.toLowerCase().match(/mt\.?\s*zion/) ? (formData.teamType || '') : '',
        onboarding2026: formData.onboarding2026 || false,
        isSelect: formData.isSelect !== false,
        logo: logoData,
        gallery: gallery,
        brandGuide: brandGuide || '',
        brandGuideName: brandGuideName || '',
        coordinates: coordinates
      }

      if (isEditMode) {
        await onEdit(programData)
      } else {
        await onAdd(programData)
      }

      // Sync ranking to ranking history if set/changed
      const rankingChanged = isEditMode
        ? (formData.ranking !== editProgram.ranking || formData.stateRanking !== editProgram.stateRanking)
        : (formData.ranking || formData.stateRanking)

      if (rankingChanged && (formData.ranking || formData.stateRanking)) {
        try {
          await addRankingMetric(sport, programData.id, {
            nationalRank: formData.ranking || null,
            stateRank: formData.stateRanking || null,
            date: new Date().toISOString().split('T')[0],
            addedBy: user?.email || 'system',
            timestamp: Date.now(),
            source: 'program-edit'
          })
        } catch (rankErr) {
          console.error('Error syncing ranking to history:', rankErr)
        }
      }

      // Reset form
      setFormData(initialFormState)
      setLogoPreview(null)
      setLogoData(null)
      setGallery([])
      onClose()
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setFormData(initialFormState)
    setLogoPreview(null)
    setLogoData(null)
    setGallery([])
    setError('')
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={handleClose}>&times;</button>
        <h2>{isEditMode ? 'Edit Program' : 'Add New Program'}</h2>

        {sport !== 'football' && (
          <div className="gender-selector">
            {GENDER_OPTIONS.map(g => (
              <button
                key={g}
                type="button"
                className={`gender-selector-btn ${formData.gender === g ? 'active' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, gender: g }))}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {formData.name?.toLowerCase().match(/mt\.?\s*zion/) && (
          <div className="gender-selector" style={{ marginTop: '8px' }}>
            <label style={{ width: '100%', marginBottom: '4px', fontSize: '13px', fontWeight: 600 }}>Team Type</label>
            {TEAM_TYPE_OPTIONS.map(t => (
              <button
                key={t}
                type="button"
                className={`gender-selector-btn ${formData.teamType === t ? 'active' : ''}`}
                onClick={() => setFormData(prev => ({ ...prev, teamType: t }))}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group school-search-group">
            <label htmlFor="name">Program Name *</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleNameChange}
              placeholder={placeholders.name}
              autoComplete="off"
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              onFocus={() => schoolSuggestions.length > 0 && setShowSuggestions(true)}
            />
            {showSuggestions && schoolSuggestions.length > 0 && (
              <div className="school-suggestions">
                {schoolSuggestions.map((s, i) => (
                  <div
                    key={i}
                    className="school-suggestion-item"
                    onMouseDown={() => handleSuggestionSelect(s)}
                  >
                    <span className="suggestion-name">{s.name}</span>
                    {(s.city || s.stateAbbr) && (
                      <span className="suggestion-loc">{[s.city, s.stateAbbr].filter(Boolean).join(', ')}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="city">City *</label>
              <input
                type="text"
                id="city"
                name="city"
                value={formData.city}
                onChange={handleInputChange}
                placeholder={placeholders.city}
              />
            </div>

            <div className="form-group">
              <label htmlFor="state">State/Province *</label>
              <select
                id="state"
                name="state"
                value={formData.state}
                onChange={handleStateChange}
              >
                <option value="">Select State/Province</option>
                <optgroup label="United States">
                  {US_STATES.map(state => (
                    <option key={state.abbr} value={state.abbr}>
                      {state.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Canada">
                  {CA_PROVINCES.map(prov => (
                    <option key={prov.abbr} value={prov.abbr}>
                      {prov.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Bahamas">
                  {BS_ISLANDS.map(isl => (
                    <option key={isl.abbr} value={isl.abbr}>
                      {isl.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="region">Region * {formData.state && formData.region && <span style={{ fontWeight: 400, fontSize: '11px', color: 'var(--text-muted)' }}>(auto-detected)</span>}</label>
              <select
                id="region"
                name="region"
                value={formData.region}
                onChange={handleInputChange}
              >
                <option value="">Select Region</option>
                {REGION_LIST.map(region => (
                  <option key={region} value={region}>{region}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="conference">Conference</label>
              <input
                type="text"
                id="conference"
                name="conference"
                value={formData.conference}
                onChange={handleInputChange}
                placeholder="e.g., Big South"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="headCoach">Head Coach</label>
            <input
              type="text"
              id="headCoach"
              name="headCoach"
              value={formData.headCoach}
              onChange={handleInputChange}
              placeholder={placeholders.coach}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="ranking">National Ranking</label>
              <input
                type="text"
                id="ranking"
                name="ranking"
                value={formData.ranking}
                onChange={handleInputChange}
                placeholder="e.g., #5, #479, Unranked"
              />
            </div>

            <div className="form-group">
              <label htmlFor="stateRanking">State Ranking</label>
              <input
                type="text"
                id="stateRanking"
                name="stateRanking"
                value={formData.stateRanking}
                onChange={handleInputChange}
                placeholder="e.g., #1, #50, Unranked"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="topProspects">Top Prospects</label>
            <input
              type="text"
              id="topProspects"
              name="topProspects"
              value={formData.topProspects}
              onChange={handleInputChange}
              placeholder="e.g., 3 five-stars"
            />
          </div>

          <div className="form-group">
            <label htmlFor="level">Program Level</label>
            <select
              id="level"
              name="level"
              value={formData.level}
              onChange={handleInputChange}
            >
              <option value="">Select Level</option>
              {(sport === 'football' ? FOOTBALL_PROGRAM_LEVELS : PROGRAM_LEVELS).map(lvl => (
                <option key={lvl} value={lvl}>{lvl}</option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="primaryColor">Primary Color</label>
              <select
                id="primaryColor"
                name="primaryColor"
                value={formData.primaryColor}
                onChange={handleInputChange}
                style={formData.primaryColor ? { borderLeft: `4px solid ${TEAM_COLORS.find(c => c.name === formData.primaryColor)?.hex || '#ccc'}` } : {}}
              >
                <option value="">Select Color</option>
                {TEAM_COLORS.map(color => (
                  <option key={color.name} value={color.name}>{color.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="secondaryColor">Secondary Color</label>
              <select
                id="secondaryColor"
                name="secondaryColor"
                value={formData.secondaryColor}
                onChange={handleInputChange}
                style={formData.secondaryColor ? { borderLeft: `4px solid ${TEAM_COLORS.find(c => c.name === formData.secondaryColor)?.hex || '#ccc'}` } : {}}
              >
                <option value="">Select Color</option>
                {TEAM_COLORS.map(color => (
                  <option key={color.name} value={color.name}>{color.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group form-checkbox">
            <label>
              <input
                type="checkbox"
                name="isSelect"
                checked={formData.isSelect}
                onChange={(e) => setFormData(prev => ({ ...prev, isSelect: e.target.checked }))}
              />
              Adidas Select Program
            </label>
            <span className="checkbox-hint">Uncheck for elite tier programs that are not officially Select</span>
          </div>

          <div className="form-group form-checkbox">
            <label>
              <input
                type="checkbox"
                name="onboarding2026"
                checked={formData.onboarding2026}
                onChange={(e) => setFormData(prev => ({ ...prev, onboarding2026: e.target.checked }))}
              />
              Onboarding 2026
            </label>
            <span className="checkbox-hint">Mark if this program is being onboarded in 2026</span>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="contactEmail">Contact Email</label>
              <input
                type="email"
                id="contactEmail"
                name="contactEmail"
                value={formData.contactEmail}
                onChange={handleInputChange}
                placeholder="coach@program.com"
              />
            </div>

            <div className="form-group">
              <label htmlFor="contactPhone">Contact Phone</label>
              <input
                type="tel"
                id="contactPhone"
                name="contactPhone"
                value={formData.contactPhone}
                onChange={handleInputChange}
                placeholder="(555) 123-4567"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="twitter">Twitter / X Handle</label>
              <input
                type="text"
                id="twitter"
                name="twitter"
                value={formData.twitter}
                onChange={handleInputChange}
                placeholder="@handle"
              />
            </div>

            <div className="form-group">
              <label htmlFor="instagram">Instagram Handle</label>
              <input
                type="text"
                id="instagram"
                name="instagram"
                value={formData.instagram}
                onChange={handleInputChange}
                placeholder="@handle"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="website">Website</label>
              <input
                type="url"
                id="website"
                name="website"
                value={formData.website}
                onChange={handleInputChange}
                placeholder="https://..."
              />
            </div>

            <div className="form-group">
              <label htmlFor="roster">Roster Link</label>
              <input
                type="url"
                id="roster"
                name="roster"
                value={formData.roster}
                onChange={handleInputChange}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="maxprepsUrl">MaxPreps URL</label>
            <input
              type="url"
              id="maxprepsUrl"
              name="maxprepsUrl"
              value={formData.maxprepsUrl}
              onChange={handleInputChange}
              placeholder="https://www.maxpreps.com/high-schools/..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="tcaStoreUrl">TCA Store URL</label>
            <input
              type="url"
              id="tcaStoreUrl"
              name="tcaStoreUrl"
              value={formData.tcaStoreUrl}
              onChange={handleInputChange}
              placeholder="https://..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="adiCustomUrl">adiCustom Uniform URL</label>
            <input
              type="url"
              id="adiCustomUrl"
              name="adiCustomUrl"
              value={formData.adiCustomUrl}
              onChange={handleInputChange}
              placeholder="https://..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="logo">Logo {!isEditMode && '*'}</label>
            <input
              type="file"
              id="logo"
              accept="image/*"
              onChange={handleLogoUpload}
            />
            {logoPreview && (
              <div className="logo-preview">
                <img src={logoPreview} alt="Logo preview" />
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="gallery">Gallery Images (optional, max 10)</label>
            <input
              type="file"
              id="gallery"
              accept="image/*"
              multiple
              onChange={handleGalleryUpload}
            />
            {gallery.length > 0 && (
              <div className="gallery-preview">
                {gallery.map((img, index) => (
                  <div key={index} className="gallery-item">
                    <img src={img} alt={`Gallery ${index + 1}`} />
                    <button
                      type="button"
                      className="gallery-remove"
                      onClick={() => removeGalleryImage(index)}
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="brandGuide">Brand Guidelines (PDF, max 10MB)</label>
            <input
              type="file"
              id="brandGuide"
              accept="application/pdf"
              onChange={handleBrandGuideUpload}
            />
            {brandGuideName && (
              <div className="brand-guide-preview">
                <span className="brand-guide-file">{brandGuideName}</span>
                <button type="button" className="brand-guide-remove" onClick={() => { setBrandGuide(null); setBrandGuideName('') }}>&times;</button>
              </div>
            )}
          </div>

          {error && <p className="error-message">{error}</p>}

          <button type="submit" className="submit-btn" disabled={isLoading}>
            {isLoading ? (isEditMode ? 'Saving...' : 'Adding...') : (isEditMode ? 'Save Changes' : 'Add Program')}
          </button>
        </form>
      </div>
    </div>
  )
}

export default AddProgramForm
