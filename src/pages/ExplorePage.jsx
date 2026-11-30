import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, LocateFixed, MapPin, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../auth/api.js'
import SiteHeader from '../components/SiteHeader.jsx'
import PlaceCard from '../components/PlaceCard.jsx'
import PlacesMap from '../components/PlacesMap.jsx'
import { categoryLabels, distanceInKilometers, facilityLabels } from '../utils/places.js'

function ExplorePage() {
  const [places, setPlaces] = useState([])
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('all')
  const [category, setCategory] = useState('all')
  const [minimumScore, setMinimumScore] = useState('0')
  const [nearbyPoint, setNearbyPoint] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [locationMessage, setLocationMessage] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/places')
      .then((result) => {
        if (active) setPlaces(result)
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
  }, [])

  const cities = useMemo(
    () => [...new Set(places.map((place) => place.city))].sort(),
    [places],
  )

  const visiblePlaces = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    const filtered = places.filter((place) => {
      const matchesQuery = !normalizedQuery
        || [place.name, place.category, place.city, place.state, place.address, place.description]
          .some((value) => value.toLocaleLowerCase().includes(normalizedQuery))
      return matchesQuery
        && (city === 'all' || place.city === city)
        && (category === 'all' || place.category === category)
        && place.accessibility_score >= Number(minimumScore)
    })

    return filtered.sort((first, second) => {
      if (nearbyPoint) {
        const firstDistance = Number.isFinite(first.latitude)
          ? distanceInKilometers(nearbyPoint, first)
          : Number.POSITIVE_INFINITY
        const secondDistance = Number.isFinite(second.latitude)
          ? distanceInKilometers(nearbyPoint, second)
          : Number.POSITIVE_INFINITY
        if (firstDistance !== secondDistance) return firstDistance - secondDistance
      }
      return second.accessibility_score - first.accessibility_score
    })
  }, [places, query, city, category, minimumScore, nearbyPoint])

  const selectedPlaces = places.filter((place) => selectedIds.includes(place.id))

  function useMyLocation() {
    setLocationMessage('')
    if (!navigator.geolocation) {
      setLocationMessage('This browser does not support location. You can still search by city.')
      return
    }
    setLocationMessage('Requesting your location. It stays in this browser and is not sent to AccessAble.')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setNearbyPoint({ latitude: coords.latitude, longitude: coords.longitude })
        setLocationMessage('Places are sorted by approximate straight-line distance. The location remains in this browser.')
      },
      (locationError) => {
        setNearbyPoint(null)
        setLocationMessage(
          locationError.code === locationError.PERMISSION_DENIED
            ? 'Location permission was denied. Search by city instead.'
            : 'Could not determine your location. Search by city instead.',
        )
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  function toggleComparison(placeId) {
    setError('')
    if (!selectedIds.includes(placeId) && selectedIds.length >= 3) {
      setError('Compare up to three places at a time.')
      return
    }
    setSelectedIds((current) => (
      current.includes(placeId)
        ? current.filter((id) => id !== placeId)
        : [...current, placeId]
    ))
  }

  return (
    <div className="app-shell phase-shell">
      <a className="skip-link" href="#explore-content">Skip to place results</a>
      <SiteHeader dashboard />
      <main className="phase-main" id="explore-content">
        <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
        <header className="phase-heading">
          <span className="section-kicker">EXPLORE PUBLIC PLACES</span>
          <h1>Find places that fit your needs</h1>
          <p>Search, filter, compare accessibility details, or view approximate demo markers on the map.</p>
        </header>

        <p className="phase-warning" role="note">
          Sample listings and their map markers are fictional and unverified. Markers are approximate city-center demo points, not venue addresses. Do not use them to plan real travel.
        </p>

        <section className="explore-controls" aria-label="Search and filter places">
          <label className="search-field">
            <span>Search by name, city, or address</span>
            <span className="search-input-wrap">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="For example, hospital or Hyderabad"
              />
            </span>
          </label>
          <label>
            <span>City</span>
            <select value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="all">All cities</option>
              {cities.map((cityName) => <option key={cityName} value={cityName}>{cityName}</option>)}
            </select>
          </label>
          <label>
            <span>Place type</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">All types</option>
              {Object.entries(categoryLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Minimum score</span>
            <select value={minimumScore} onChange={(event) => setMinimumScore(event.target.value)}>
              <option value="0">Any score</option>
              <option value="50">50 and above</option>
              <option value="70">70 and above</option>
              <option value="85">85 and above</option>
            </select>
          </label>
          <button className="button button-secondary location-button" type="button" onClick={useMyLocation}>
            <LocateFixed size={17} aria-hidden="true" /> Sort near me
          </button>
        </section>
        {locationMessage && <p className="phase-status" role="status">{locationMessage}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}

        <section className="map-panel" aria-labelledby="explore-map-title">
          <div className="phase-section-heading">
            <div>
              <h2 id="explore-map-title">Map view</h2>
              <p>Map tiles are from OpenStreetMap. Demo place points are approximate and unverified.</p>
            </div>
            <span className="map-source">OpenStreetMap</span>
          </div>
          {!loading && visiblePlaces.length > 0 && <PlacesMap places={visiblePlaces} />}
          {!loading && visiblePlaces.length === 0 && <p className="empty-state">No matching places to show on the map.</p>}
        </section>

        <section className="phase-section" aria-labelledby="results-title">
          <div className="phase-section-heading">
            <div>
              <h2 id="results-title">Places ({visiblePlaces.length})</h2>
              <p>{nearbyPoint ? 'Sorted by approximate distance, then score.' : 'Sorted by accessibility score.'}</p>
            </div>
            <Link className="text-link" to="/reports/new"><MapPin size={16} /> Report an issue</Link>
          </div>
          {loading && <p className="places-loading" role="status">Loading places…</p>}
          {!loading && error && places.length === 0 && <p className="empty-state">Places could not be loaded.</p>}
          {!loading && visiblePlaces.length > 0 && (
            <div className="place-cards-grid explore-place-grid">
              {visiblePlaces.map((place) => (
                <article className="explore-place-item" key={place.id}>
                  <label className="compare-select">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(place.id)}
                      onChange={() => toggleComparison(place.id)}
                      aria-label={`Add ${place.name} to comparison`}
                    />
                    <span>Compare</span>
                  </label>
                  <PlaceCard place={place} />
                  {nearbyPoint && Number.isFinite(place.latitude) && (
                    <p className="place-distance">
                      Approx. {distanceInKilometers(nearbyPoint, place).toFixed(1)} km straight-line distance
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
          {!loading && !error && visiblePlaces.length === 0 && (
            <p className="empty-state">No places match these filters. Try broadening your search.</p>
          )}
        </section>

        {selectedPlaces.length > 0 && (
          <section className="comparison-panel" aria-labelledby="comparison-title">
            <div className="phase-section-heading">
              <div>
                <h2 id="comparison-title">Compare places</h2>
                <p>Listed facility information is not independently verified.</p>
              </div>
              <button className="text-button" type="button" onClick={() => setSelectedIds([])}>Clear comparison</button>
            </div>
            <div className="comparison-table-wrap" role="region" aria-label="Place comparison table" tabIndex="0">
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th scope="col">Facility / score</th>
                    {selectedPlaces.map((place) => (
                      <th scope="col" key={place.id}>{place.name}<small>{place.city}</small></th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Accessibility score</th>
                    {selectedPlaces.map((place) => <td key={place.id}>{place.accessibility_score}/100 · {place.verification_status}</td>)}
                  </tr>
                  {Object.entries(facilityLabels).map(([key, label]) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      {selectedPlaces.map((place) => (
                        <td key={place.id}>
                          {place.available_facilities.includes(key) ? 'Listed' : 'Not listed'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="phase-footer-links">
          <Link className="dashboard-next-link" to="/navigation">Try simulated navigation <ArrowRight size={16} /></Link>
          <Link className="dashboard-next-link" to="/reports">View my reports <ArrowRight size={16} /></Link>
        </div>
      </main>
    </div>
  )
}

export default ExplorePage
