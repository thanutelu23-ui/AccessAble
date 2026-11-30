import { useEffect, useState } from 'react'
import { ArrowLeft, Navigation, TriangleAlert } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../auth/api.js'
import SiteHeader from '../components/SiteHeader.jsx'
import PlaceCard from '../components/PlaceCard.jsx'
import PlacesMap from '../components/PlacesMap.jsx'

function PlaceDetailsPage() {
  const { placeId } = useParams()
  const [place, setPlace] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    apiRequest(`/places/${placeId}`)
      .then((result) => {
        if (active) setPlace(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [placeId])

  return (
    <div className="app-shell phase-shell">
      <a className="skip-link" href="#place-details">Skip to place details</a>
      <SiteHeader dashboard />
      <main className="phase-main" id="place-details">
        <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to places</Link>
        {loading && <p className="places-loading" role="status">Loading place details…</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {place && (
          <>
            <header className="phase-heading">
              <span className="section-kicker">PLACE DETAILS</span>
              <h1>{place.name}</h1>
              <p>{place.address} · {place.city}, {place.state}</p>
            </header>
            {place.is_sample && (
              <p className="phase-warning" role="note">
                Fictional, unverified demo place. Its map point is an approximate city-center marker, not this venue's location. Do not use it to plan a real trip.
              </p>
            )}
            <div className="detail-actions">
              <Link className="button button-primary" to={`/navigation?place=${place.id}`}>
                <Navigation size={17} aria-hidden="true" /> Preview simulated route
              </Link>
              <Link className="button button-secondary" to="/reports/new">
                <TriangleAlert size={17} aria-hidden="true" /> Report an issue
              </Link>
            </div>
            <section className="detail-layout">
              <PlaceCard place={place} />
              <div className="map-panel">
                <div className="phase-section-heading">
                  <div>
                    <h2>Approximate map marker</h2>
                    <p>OpenStreetMap · sample markers do not identify the actual venue.</p>
                  </div>
                </div>
                {Number.isFinite(place.latitude) && Number.isFinite(place.longitude)
                  ? <PlacesMap places={[place]} label={`Approximate map marker for ${place.name}`} />
                  : <p className="empty-state">No coordinates have been entered for this place.</p>}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default PlaceDetailsPage
