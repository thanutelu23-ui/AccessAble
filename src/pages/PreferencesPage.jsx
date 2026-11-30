import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Save } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader.jsx'
import { useAuth } from '../auth/context.js'
import { apiRequest } from '../auth/api.js'

const languages = [
  { value: 'en-IN', label: 'Indian English' },
  { value: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { value: 'te-IN', label: 'Telugu (తెలుగు)' },
]

function PreferencesPage() {
  const { isLoading: authLoading, token, user } = useAuth()
  const [preferences, setPreferences] = useState({
    preferred_language: 'en-IN',
    accessibility_needs: [],
  })
  const [facilities, setFacilities] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!token || !user) return undefined

    let active = true
    Promise.all([
      apiRequest('/profile/preferences', { token }),
      apiRequest('/scoring/weights'),
    ])
      .then(([savedPreferences, scoreWeights]) => {
        if (!active) return
        setPreferences(savedPreferences)
        setFacilities(scoreWeights.facilities)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [token, user])

  if (authLoading) {
    return <main className="auth-loading" aria-live="polite">Checking your sign-in…</main>
  }
  if (!user || !token) {
    return <Navigate to="/login" replace />
  }

  function toggleNeed(key) {
    setSaved(false)
    setPreferences((current) => ({
      ...current,
      accessibility_needs: current.accessibility_needs.includes(key)
        ? current.accessibility_needs.filter((need) => need !== key)
        : [...current.accessibility_needs, key],
    }))
  }

  async function savePreferences(event) {
    event.preventDefault()
    setError('')
    setSaved(false)
    setIsSaving(true)
    try {
      const updated = await apiRequest('/profile/preferences', {
        method: 'PUT',
        token,
        body: preferences,
      })
      setPreferences(updated)
      setSaved(true)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="app-shell preferences-shell">
      <a className="skip-link" href="#preferences-form">Skip to preferences</a>
      <SiteHeader dashboard />
      <main className="preferences-main" id="main-content">
        <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
        <section className="preferences-card" aria-labelledby="preferences-title">
          <span className="section-kicker">PERSONALIZE YOUR EXPERIENCE</span>
          <h1 id="preferences-title">Your accessibility preferences</h1>
          <p className="preferences-intro">
            Choose the facilities that matter to you. You can update these choices any time.
          </p>

          {isLoading ? (
            <p className="preferences-loading" role="status">Loading your saved preferences…</p>
          ) : (
            <form id="preferences-form" className="preferences-form" onSubmit={savePreferences}>
              <label className="language-field">
                <span>Preferred language</span>
                <select
                  value={preferences.preferred_language}
                  onChange={(event) => {
                    setSaved(false)
                    setPreferences((current) => ({
                      ...current,
                      preferred_language: event.target.value,
                    }))
                  }}
                >
                  {languages.map((language) => (
                    <option key={language.value} value={language.value}>{language.label}</option>
                  ))}
                </select>
              </label>

              <fieldset className="needs-fieldset">
                <legend>Facilities I want to find</legend>
                <p>Select any facilities that would make a visit easier for you.</p>
                <div className="needs-grid">
                  {facilities.map((facility) => (
                    <label className="need-option" key={facility.key}>
                      <input
                        type="checkbox"
                        checked={preferences.accessibility_needs.includes(facility.key)}
                        onChange={() => toggleNeed(facility.key)}
                      />
                      <span className="need-option-copy">
                        <strong>{facility.label}</strong>
                        <small>Scoring weight: {facility.weight} points</small>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {error && <p className="auth-error" role="alert">{error}</p>}
              {saved && <p className="save-confirmation" role="status"><Check size={16} /> Preferences saved to your account.</p>}
              <button className="button button-primary preferences-save" type="submit" disabled={isSaving || isLoading}>
                <Save size={17} aria-hidden="true" /> {isSaving ? 'Saving…' : 'Save preferences'}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  )
}

export default PreferencesPage
