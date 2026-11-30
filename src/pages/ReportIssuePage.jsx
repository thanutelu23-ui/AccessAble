import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Camera, MapPin, Mic, Send, Square } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context.js'
import { apiRequest } from '../auth/api.js'
import SiteHeader from '../components/SiteHeader.jsx'

const issueTypes = [
  ['damaged_ramp', 'Damaged wheelchair ramp'],
  ['blocked_footpath', 'Blocked footpath'],
  ['broken_elevator', 'Broken elevator'],
  ['inaccessible_entrance', 'Inaccessible entrance'],
  ['missing_facility', 'Missing accessibility facility'],
  ['other', 'Other accessibility issue'],
]

function ReportIssuePage() {
  const { token, user } = useAuth()
  const navigate = useNavigate()
  const recognitionRef = useRef(null)
  const [issueType, setIssueType] = useState('damaged_ramp')
  const [description, setDescription] = useState('')
  const [placeId, setPlaceId] = useState('')
  const [places, setPlaces] = useState([])
  const [city, setCity] = useState('')
  const [locationText, setLocationText] = useState('')
  const [coordinates, setCoordinates] = useState(null)
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const photoPreviewRef = useRef('')
  const [isListening, setIsListening] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [voiceMessage, setVoiceMessage] = useState('')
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
    return () => {
      active = false
    }
  }, [])

  useEffect(() => () => {
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current)
    const recognition = recognitionRef.current
    if (recognition) {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      recognition.abort()
    }
  }, [])

  function updatePhoto(selectedPhoto) {
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current)
    photoPreviewRef.current = selectedPhoto ? URL.createObjectURL(selectedPhoto) : ''
    setPhotoPreview(photoPreviewRef.current)
    setPhoto(selectedPhoto)
  }

  function startVoiceDescription() {
    setVoiceMessage('')
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!Recognition) {
      setVoiceMessage('Speech recognition is not available in this browser. Type or edit the description instead.')
      return
    }
    const recognition = new Recognition()
    recognition.lang = user?.preferred_language ?? 'en-IN'
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const spokenText = Array.from(event.results)
        .slice(event.resultIndex)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript.trim())
        .filter(Boolean)
        .join(' ')
      if (spokenText) {
        setDescription((current) => `${current.trim()}${current.trim() ? ' ' : ''}${spokenText}`)
      }
    }
    recognition.onerror = (event) => {
      const messages = {
        'not-allowed': 'Microphone permission was denied. Allow access or type the description.',
        'no-speech': 'No speech was detected. Try again or type the description.',
        'audio-capture': 'No microphone was found. Type the description instead.',
        network: 'Speech recognition could not connect. Try again or type the description.',
      }
      setVoiceMessage(messages[event.error] ?? 'Speech recognition failed. Retry or type the description.')
      setIsListening(false)
      recognitionRef.current = null
    }
    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
      setIsListening(true)
      setVoiceMessage('Listening. Your speech will appear as editable text.')
    } catch (startError) {
      setVoiceMessage(`Could not start speech recognition: ${startError.message}`)
      recognitionRef.current = null
    }
  }

  function stopVoiceDescription() {
    recognitionRef.current?.stop()
    setIsListening(false)
    setVoiceMessage('Speech input stopped. Review or edit the text before sending.')
  }

  function choosePhoto(event) {
    const selected = event.target.files?.[0] ?? null
    setError('')
    if (selected && !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      updatePhoto(null)
      setError('Choose a JPEG, PNG, or WebP image.')
      event.target.value = ''
      return
    }
    if (selected && selected.size > 5 * 1024 * 1024) {
      updatePhoto(null)
      setError('Images must be 5 MB or smaller.')
      event.target.value = ''
      return
    }
    updatePhoto(selected)
  }

  function useCurrentLocation() {
    setLocationMessage('')
    if (!navigator.geolocation) {
      setLocationMessage('Location is not supported by this browser. You can enter the place details manually.')
      return
    }
    setLocationMessage('Requesting permission. Coordinates are included only if you submit this report.')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCoordinates({ latitude: coords.latitude, longitude: coords.longitude })
        setLocationMessage('Location selected. Coordinates will be attached only when you submit this report.')
      },
      (locationError) => {
        setLocationMessage(
          locationError.code === locationError.PERMISSION_DENIED
            ? 'Location permission was denied. Enter the city or place details manually.'
            : 'Could not determine location. Enter the city or place details manually.',
        )
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  async function submitReport(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    const formData = new FormData()
    formData.append('issue_type', issueType)
    formData.append('description', description)
    if (placeId) formData.append('place_id', placeId)
    if (city.trim()) formData.append('city', city.trim())
    if (locationText.trim()) formData.append('location_text', locationText.trim())
    if (coordinates) {
      formData.append('latitude', String(coordinates.latitude))
      formData.append('longitude', String(coordinates.longitude))
    }
    if (photo) formData.append('photo', photo)

    try {
      await apiRequest('/reports', { method: 'POST', token, formData })
      navigate('/reports', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell phase-shell">
      <a className="skip-link" href="#report-form">Skip to issue report form</a>
      <SiteHeader dashboard />
      <main className="phase-main form-page-main">
        <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
        <header className="phase-heading">
          <span className="section-kicker">HELP IMPROVE ACCESSIBILITY</span>
          <h1>Report an accessibility issue</h1>
          <p>Share what happened. Voice input is transcribed into editable text before submission.</p>
        </header>
        <p className="phase-warning" role="note">
          Reports are stored for administrator review and begin as Pending. Do not include sensitive personal information in descriptions or photos.
        </p>

        <form id="report-form" className="phase-form report-form" onSubmit={submitReport}>
          <label>
            <span>Issue type</span>
            <select value={issueType} onChange={(event) => setIssueType(event.target.value)}>
              {issueTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>

          <label>
            <span>Related place (optional)</span>
            <select value={placeId} onChange={(event) => setPlaceId(event.target.value)}>
              <option value="">No listed place / other location</option>
              {places.map((place) => (
                <option value={place.id} key={place.id}>
                  {place.name} · {place.city}{place.is_sample ? ' · sample' : ''}
                </option>
              ))}
            </select>
            <small>Linking a place lets an administrator review the related facility record.</small>
          </label>

          <label>
            <span>Description</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              minLength={10}
              maxLength={3000}
              required
              rows={5}
              placeholder="Describe the issue and where it is. Please review speech transcription before submitting."
            />
            <small>{description.length}/3000 characters · minimum 10</small>
          </label>
          <div className="voice-report-controls">
            <button
              className="button button-secondary"
              type="button"
              onClick={isListening ? stopVoiceDescription : startVoiceDescription}
            >
              {isListening ? <Square size={16} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
              {isListening ? 'Stop voice input' : 'Describe by voice'}
            </button>
            <span>Language: {user?.preferred_language ?? 'en-IN'}</span>
          </div>
          {voiceMessage && <p className="phase-status" role="status">{voiceMessage}</p>}

          <div className="report-location-fields">
            <label>
              <span>City (optional)</span>
              <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} />
            </label>
            <label>
              <span>Place or landmark (optional)</span>
              <input
                value={locationText}
                onChange={(event) => setLocationText(event.target.value)}
                maxLength={240}
                placeholder="For example, north entrance"
              />
            </label>
            <button className="button button-secondary" type="button" onClick={useCurrentLocation}>
              <MapPin size={17} aria-hidden="true" /> Select current location
            </button>
          </div>
          {coordinates && (
            <p className="phase-status" role="status">
              Selected coordinates: {coordinates.latitude.toFixed(5)}, {coordinates.longitude.toFixed(5)}
              <button className="inline-remove-button" type="button" onClick={() => setCoordinates(null)}>Remove</button>
            </p>
          )}
          {locationMessage && <p className="phase-status" role="status">{locationMessage}</p>}

          <label className="photo-field">
            <span>Photo (optional)</span>
            <span className="photo-picker">
              <Camera size={19} aria-hidden="true" />
              <span>Choose an image, up to 5 MB</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
            </span>
          </label>
          {photo && (
            <div className="report-photo-preview">
              <img src={photoPreview} alt="Preview of the selected accessibility issue photo" />
              <div>
                <p>{photo.name} · {(photo.size / 1024).toFixed(0)} KB</p>
                <button className="text-button" type="button" onClick={() => updatePhoto(null)}>Remove photo</button>
              </div>
            </div>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-primary form-submit" type="submit" disabled={isSubmitting}>
            <Send size={17} aria-hidden="true" /> {isSubmitting ? 'Submitting…' : 'Submit report'}
          </button>
        </form>
      </main>
    </div>
  )
}

export default ReportIssuePage
