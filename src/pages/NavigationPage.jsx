import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, LocateFixed, Volume2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/context.js'
import { apiRequest } from '../auth/api.js'
import IndoorDemoMap from '../components/IndoorDemoMap.jsx'
import PlacesMap from '../components/PlacesMap.jsx'
import SiteHeader from '../components/SiteHeader.jsx'

const routeInstructions = {
  'en-IN': (place, start) => [
    `Start from ${start}.`,
    `The map shows an illustrative straight line toward ${place}.`,
    'This route is simulated and does not provide turn-by-turn or step-free navigation.',
    'Confirm the location, route, and accessibility details directly before travelling.',
  ],
  'hi-IN': (place, start) => [
    `${start} से शुरू करें।`,
    `मानचित्र ${place} की ओर एक सांकेतिक सीधी रेखा दिखाता है।`,
    'यह मार्ग केवल सिमुलेशन है; यह मोड़-दर-मोड़ या बाधा-मुक्त मार्गदर्शन नहीं देता।',
    'यात्रा से पहले स्थान, मार्ग और पहुंच-सुविधाओं की पुष्टि करें।',
  ],
  'te-IN': (place, start) => [
    `${start} నుంచి ప్రారంభించండి.`,
    `మ్యాప్ ${place} వైపు సూచనాత్మక సరళ రేఖను చూపిస్తుంది.`,
    'ఈ మార్గం అనుకరణ మాత్రమే; మలుపుల వారీగా లేదా అడ్డంకులు లేని మార్గదర్శకత్వం కాదు.',
    'ప్రయాణానికి ముందు ప్రదేశం, మార్గం, సౌకర్యాలను ధృవీకరించండి.',
  ],
}

const indoorInstructions = {
  'en-IN': [
    'Sample entrance to reception, then follow the marked corridor to the elevator.',
    'The sample floor plan is fictional and has not been checked against a real building.',
  ],
  'hi-IN': [
    'नमूना प्रवेश द्वार से रिसेप्शन तक जाएँ, फिर चिह्नित गलियारे से लिफ्ट तक जाएँ।',
    'यह नमूना फ्लोर प्लान काल्पनिक है और किसी वास्तविक इमारत से सत्यापित नहीं है।',
  ],
  'te-IN': [
    'నమూనా ప్రవేశద్వారం నుంచి రిసెప్షన్‌కు వెళ్లి, గుర్తించిన కారిడార్ ద్వారా లిఫ్ట్‌కు వెళ్లండి.',
    'ఈ నమూనా ఫ్లోర్ ప్లాన్ కల్పితం; నిజమైన భవనంతో ధృవీకరించబడలేదు.',
  ],
}

function NavigationPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const requestedPlaceId = searchParams.get('place') ?? ''
  const [places, setPlaces] = useState([])
  const [destinationId, setDestinationId] = useState(requestedPlaceId)
  const [originMode, setOriginMode] = useState('demo')
  const [deviceLocation, setDeviceLocation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [locationMessage, setLocationMessage] = useState('')
  const [speechMessage, setSpeechMessage] = useState('')
  const language = user?.preferred_language ?? 'en-IN'

  useEffect(() => {
    let active = true
    apiRequest('/places')
      .then((result) => {
        if (active) {
          setPlaces(result)
          const requestedPlace = result.find(
            (place) => String(place.id) === requestedPlaceId
              && Number.isFinite(place.latitude)
              && Number.isFinite(place.longitude),
          )
          const firstMappedPlace = requestedPlace ?? result.find(
            (place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude),
          )
          if (firstMappedPlace) setDestinationId(String(firstMappedPlace.id))
        }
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
  }, [requestedPlaceId])

  useEffect(() => () => {
    window.speechSynthesis?.cancel()
  }, [])

  const destinations = useMemo(
    () => places.filter(
      (place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude),
    ),
    [places],
  )
  const destination = destinations.find((place) => String(place.id) === destinationId) ?? null
  const origin = useMemo(() => {
    if (!destination) return null
    if (originMode === 'device' && deviceLocation) return deviceLocation
    return {
      latitude: destination.latitude + 0.006,
      longitude: destination.longitude - 0.006,
      label: `Illustrative start near ${destination.city}`,
    }
  }, [destination, originMode, deviceLocation])
  const spokenRoute = routeInstructions[language] ?? routeInstructions['en-IN']
  const spokenIndoor = indoorInstructions[language] ?? indoorInstructions['en-IN']
  const routeSteps = destination
    ? spokenRoute(destination.name, origin?.label ?? 'your selected location')
    : []

  function useDeviceLocation() {
    setLocationMessage('')
    if (!navigator.geolocation) {
      setLocationMessage('Location is not supported by this browser. You can use the simulated start instead.')
      return
    }
    setLocationMessage('Requesting permission. Your device coordinates stay in this browser and are not sent to the API.')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDeviceLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
          label: 'Your current device location',
        })
        setOriginMode('device')
        setLocationMessage('Device location is shown only in this browser. The route line remains simulated.')
      },
      (locationError) => {
        setLocationMessage(
          locationError.code === locationError.PERMISSION_DENIED
            ? 'Location permission was denied. Use the simulated starting point instead.'
            : 'Could not determine location. Use the simulated starting point instead.',
        )
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  function speak(instructions) {
    setSpeechMessage('')
    if (!('speechSynthesis' in window)) {
      setSpeechMessage('Speech playback is unavailable in this browser. Instructions are shown as text.')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(instructions.join(' '))
    utterance.lang = language
    utterance.onerror = () => setSpeechMessage('Could not play speech. The instructions remain available as text.')
    window.speechSynthesis.speak(utterance)
  }

  return (
    <div className="app-shell phase-shell">
      <a className="skip-link" href="#navigation-content">Skip to navigation options</a>
      <SiteHeader dashboard />
      <main className="phase-main" id="navigation-content">
        <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
        <header className="phase-heading">
          <span className="section-kicker">ACCESSIBLE NAVIGATION DEMO</span>
          <h1>Preview a route</h1>
          <p>Choose a destination and hear the same instructions that are displayed on screen.</p>
        </header>

        <p className="phase-warning" role="note">
          Routes are simulated straight lines, not turn-by-turn or accessibility-verified directions. Sample map points are approximate city-center markers. Never rely on this demo for real travel.
        </p>

        <section className="navigation-panel" aria-labelledby="outdoor-route-title">
          <div className="phase-section-heading">
            <div>
              <h2 id="outdoor-route-title">Outdoor route demonstration</h2>
              <p>OpenStreetMap tiles with a simulated line between the selected start and destination.</p>
            </div>
          </div>
          <div className="navigation-controls">
            <label>
              <span>Destination</span>
              <select
                value={destinationId}
                onChange={(event) => setDestinationId(event.target.value)}
                disabled={loading || destinations.length === 0}
              >
                {destinations.map((place) => (
                  <option value={place.id} key={place.id}>{place.name} · {place.city}</option>
                ))}
              </select>
            </label>
            <button className="button button-secondary" type="button" onClick={useDeviceLocation}>
              <LocateFixed size={17} aria-hidden="true" /> Use device location
            </button>
            {originMode === 'device' && (
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setOriginMode('demo')
                  setLocationMessage('Using an illustrative starting point instead.')
                }}
              >
                Use demo start
              </button>
            )}
          </div>
          {locationMessage && <p className="phase-status" role="status">{locationMessage}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {loading && <p className="places-loading" role="status">Loading destinations…</p>}
          {!loading && destinations.length === 0 && (
            <p className="empty-state">No places with coordinates are available for this map demo.</p>
          )}
          {destination && origin && (
            <div className="navigation-map-layout">
              <PlacesMap
                places={[destination]}
                origin={origin}
                destination={destination}
                route
                label="Simulated route map"
              />
              <div className="route-instructions">
                <h3>Route instructions</h3>
                <ol>
                  {routeSteps.map((step) => <li key={step}>{step}</li>)}
                </ol>
                <button className="button button-primary" type="button" onClick={() => speak(routeSteps)}>
                  <Volume2 size={17} aria-hidden="true" /> Read instructions aloud
                </button>
                {speechMessage && <p className="phase-status" role="status">{speechMessage}</p>}
              </div>
            </div>
          )}
        </section>

        <section className="navigation-panel indoor-demo-panel" aria-labelledby="indoor-demo-title">
          <div className="phase-section-heading">
            <div>
              <h2 id="indoor-demo-title">Sample indoor navigation</h2>
              <p>Fictional hospital floor plan: entrance → reception → elevator.</p>
            </div>
            <button className="button button-secondary" type="button" onClick={() => speak(spokenIndoor)}>
              <Volume2 size={17} aria-hidden="true" /> Read indoor steps
            </button>
          </div>
          <p className="phase-warning compact-warning">
            This predefined floor plan and route are simulated examples, not a real building survey.
          </p>
          <IndoorDemoMap />
          <ol className="indoor-steps">
            {spokenIndoor.map((step) => <li key={step}>{step}</li>)}
          </ol>
          {speechMessage && <p className="phase-status" role="status">{speechMessage}</p>}
        </section>
      </main>
    </div>
  )
}

export default NavigationPage
