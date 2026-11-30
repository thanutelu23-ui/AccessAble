import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  MapPin,
  Mic,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader.jsx'
import { useAuth } from '../auth/context.js'
import PlaceCard from '../components/PlaceCard.jsx'
import { apiRequest } from '../auth/api.js'

function DashboardPage() {
  const { authError, logout, user } = useAuth()
  const [places, setPlaces] = useState([])
  const [selectedCity, setSelectedCity] = useState('all')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [placesError, setPlacesError] = useState('')
  const [placesLoading, setPlacesLoading] = useState(true)

  useEffect(() => {
    let active = true
    apiRequest('/places')
      .then((result) => {
        if (active) setPlaces(result)
      })
      .catch((requestError) => {
        if (active) setPlacesError(requestError.message)
      })
      .finally(() => {
        if (active) setPlacesLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const cities = useMemo(
    () => [...new Set(places.map((place) => place.city))].sort(),
    [places],
  )
  const filteredPlaces = places.filter((place) => (
    (selectedCity === 'all' || place.city === selectedCity)
    && (selectedCategory === 'all' || place.category === selectedCategory)
  ))

  return (
    <div className="app-shell dashboard-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader dashboard />

      <main id="main-content" className="dashboard-main">
        <Link className="back-link" to="/"><ArrowLeft size={16} /> Back to home</Link>
        <section className="dashboard-welcome">
          <div>
            <span className="section-kicker">YOUR ACCESSABLE SPACE</span>
            <h1>{user ? `Welcome, ${user.full_name}` : 'Where would you like to go?'}</h1>
            <p>Find a place that fits your needs. Start by asking, or explore a category.</p>
          </div>
          <div className="welcome-actions">
            {user
              ? <button className="sign-out-button" type="button" onClick={logout}>Sign out</button>
              : <Link className="create-account-link" to="/register">Create account</Link>}
            <div className="welcome-icon" aria-hidden="true"><MapPin size={28} /></div>
          </div>
        </section>
        {authError && <p className="auth-error auth-session-error" role="alert">{authError}</p>}

        <section className="assistant-panel" aria-labelledby="assistant-title">
          <div className="assistant-panel-content">
            <div className="assistant-panel-heading">
              <span className="assistant-mini-icon"><AudioLines size={19} /></span>
              <div>
                <span className="assistant-status">YOUR VOICE ASSISTANT</span>
                <h2 id="assistant-title">Tell me what you’re looking for</h2>
              </div>
            </div>
            <p>Try asking for a wheelchair-friendly hospital, or tell me which facilities you need.</p>
            <div className="assistant-actions">
              <Link className="button button-voice" to={user ? '/assistant' : '/login'}>
                <Mic size={19} aria-hidden="true" /> Voice assistant <span className="coming-soon">te · hi · en</span>
              </Link>
              <Link className="text-alternative" to={user ? '/assistant' : '/login'}>
                Type a request <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <p className="phase-note" id="voice-phase-note">
              Speech input, editable transcripts, and text requests are supported. The sample assistant does not use your device location.
            </p>
          </div>
          <div className="assistant-art" aria-hidden="true">
            <div className="sound-wave"><span /><span /><span /><span /><span /><span /><span /><span /><span /></div>
            <div className="mic-orbit"><Mic size={28} /></div>
            <span className="art-dot art-dot-one" /><span className="art-dot art-dot-two" />
          </div>
        </section>

        <section className="dashboard-section" id="discover" aria-labelledby="sample-places-title">
          <div className="dashboard-section-heading">
            <div>
              <span className="section-kicker">ILLUSTRATIVE SAMPLE DATA</span>
              <h2 id="sample-places-title">Sample places and scores</h2>
            </div>
            <Link className="dashboard-next-link" to="/explore">Explore map and compare <ArrowRight size={16} /></Link>
          </div>
          <div className="place-filters">
            <label>
              <span>City</span>
              <select value={selectedCity} onChange={(event) => setSelectedCity(event.target.value)}>
                <option value="all">All sample cities</option>
                {cities.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </label>
            <label>
              <span>Place type</span>
              <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
                <option value="all">All types</option>
                <option value="hospital">Hospital</option>
                <option value="railway_station">Railway station</option>
                <option value="shopping_mall">Shopping mall</option>
                <option value="airport">Airport</option>
                <option value="government_building">Government building</option>
              </select>
            </label>
          </div>
          <p className="sample-data-caution">
            These fictional examples demonstrate the scoring system only. Facilities are unverified and must not be used to plan real trips.
          </p>
          {placesError && <p className="auth-error" role="alert">{placesError}</p>}
          {placesLoading ? (
            <p className="places-loading" role="status">Loading sample places…</p>
          ) : filteredPlaces.length ? (
            <div className="place-cards-grid">
              {filteredPlaces.map((place) => <PlaceCard key={place.id} place={place} />)}
            </div>
          ) : (
            <p className="places-loading" role="status">No sample places match those filters.</p>
          )}
        </section>

        <section className="dashboard-bottom" id="accessibility">
          <article className="accessibility-note">
            <div className="note-icon"><ShieldCheck size={20} /></div>
            <div>
              <h2>Set the access needs that matter to you</h2>
              <p>Your saved choices will help personalize the assistant and recommendations.</p>
            </div>
          </article>
          <Link className="dashboard-next-link" to={user ? '/preferences' : '/login'}>
            {user ? 'Manage preferences' : 'Sign in to save preferences'} <ArrowRight size={16} />
          </Link>
        </section>
      </main>
      <footer className="site-footer dashboard-footer">
        <span>AccessAble · Voice and sample-data demo</span>
        <span>Built for inclusive journeys</span>
      </footer>
    </div>
  )
}

export default DashboardPage
