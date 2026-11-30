import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  AudioLines,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader.jsx'
import PlaceCard from '../components/PlaceCard.jsx'
import { useAuth } from '../auth/context.js'
import { apiRequest } from '../auth/api.js'

const LANGUAGE_GREETING = {
  'en-IN': 'Hello! Tell me what kind of place you need and which facilities matter to you.',
  'hi-IN': 'नमस्ते! बताइए आपको किस तरह की जगह और कौन-सी सुविधाएँ चाहिए।',
  'te-IN': 'నమస్కారం! మీకు ఏ రకమైన ప్రదేశం, ఏ సౌకర్యాలు కావాలో చెప్పండి.',
}

const SPEECH_ERRORS = {
  'not-allowed': 'Microphone permission was denied. Allow microphone access in browser settings, or type your request.',
  'service-not-allowed': 'The browser speech service is unavailable. You can type your request instead.',
  'no-speech': 'No speech was detected. Try again in a quieter place, or edit the transcript below.',
  'audio-capture': 'No microphone was found. Connect a microphone or type your request.',
  network: 'The browser speech service had a network problem. Retry or type your request.',
  aborted: 'Speech listening stopped. You can retry or type your request.',
  'language-not-supported': 'This browser does not support speech recognition for the selected language. Type your request instead.',
}

function getRecognitionConstructor() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
}

function VoiceAssistantPage() {
  const { isLoading: authLoading, token, user } = useAuth()
  const [language, setLanguage] = useState(user?.preferred_language ?? 'en-IN')
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState([])
  const [isListening, setIsListening] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const [requestError, setRequestError] = useState('')
  const [speechNotice, setSpeechNotice] = useState('')
  const recognitionRef = useRef(null)
  const recognitionSupported = Boolean(getRecognitionConstructor())

  useEffect(() => {
    if (!token) return undefined

    let active = true
    apiRequest('/profile/preferences', { token })
      .then((preferences) => {
        if (active) setLanguage(preferences.preferred_language)
      })
      .catch((error) => {
        if (active) setRequestError(`Could not load your saved voice language. ${error.message}`)
      })
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => () => {
    recognitionRef.current?.abort()
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
  }, [])

  if (authLoading) {
    return <main className="auth-loading" aria-live="polite">Checking your sign-in…</main>
  }
  if (!user || !token) {
    return <Navigate to="/login" replace />
  }

  function startListening() {
    const Recognition = getRecognitionConstructor()
    if (!Recognition) {
      setVoiceError('Speech recognition is not available in this browser. You can type your request below.')
      return
    }

    setVoiceError('')
    setRequestError('')
    setDraft('')
    const recognition = new Recognition()
    recognition.lang = language
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join('')
      setDraft(transcript)
    }
    recognition.onerror = (event) => {
      setVoiceError(SPEECH_ERRORS[event.error] ?? 'Speech could not be recognized. Retry or type your request.')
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
    } catch (error) {
      setIsListening(false)
      setVoiceError(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? SPEECH_ERRORS['not-allowed']
          : 'The microphone could not start. Check browser permission and retry.',
      )
      recognitionRef.current = null
    }
  }

  function stopListening() {
    if (!recognitionRef.current) return
    try {
      recognitionRef.current.stop()
    } catch {
      setVoiceError('Speech listening could not stop cleanly. You can still edit the transcript.')
      setIsListening(false)
      recognitionRef.current = null
    }
  }

  function readAloud(text) {
    if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setSpeechNotice('Text is available, but speech output is not supported in this browser.')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.lang = language
    utterance.onerror = () => setSpeechNotice('Speech playback stopped. The response is still available as text.')
    utterance.onend = () => setSpeechNotice('')
    setSpeechNotice('')
    window.speechSynthesis.speak(utterance)
  }

  function stopSpeaking() {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel()
      setSpeechNotice('Speech playback stopped. The response is still available as text.')
    }
  }

  async function submitQuery(event) {
    event.preventDefault()
    const query = draft.trim()
    if (!query) {
      setRequestError('Enter or dictate a request before sending it.')
      return
    }

    setRequestError('')
    setIsSubmitting(true)
    const conversationContext = messages.slice(-8).map((message) => ({
      role: message.role,
      content: message.content,
      place_ids: message.placeIds ?? [],
    }))
    try {
      const response = await apiRequest('/assistant/query', {
        method: 'POST',
        token,
        body: { query, language, conversation_context: conversationContext },
      })
      setMessages((current) => [
        ...current,
        { role: 'user', content: query, placeIds: [] },
        {
          role: 'assistant',
          content: response.assistant_text,
          placeIds: response.recommended_places.map((place) => place.id),
          places: response.recommended_places,
          mode: response.mode,
          notice: response.notice,
        },
      ])
      setDraft('')
      readAloud(response.assistant_text)
    } catch (error) {
      setRequestError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell assistant-shell">
      <a className="skip-link" href="#assistant-input">Skip to assistant input</a>
      <SiteHeader dashboard />
      <main className="voice-main" id="main-content">
        <Link className="back-link" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
        <section className="voice-heading">
          <span className="section-kicker">VOICE-FIRST PLACE SEARCH</span>
          <h1>Ask AccessAble</h1>
          <p>Speak naturally or type. Review and edit the transcript before sending it.</p>
        </section>

        <aside className="voice-privacy-note">
          Browser speech recognition handles microphone input. AccessAble receives only the transcript you submit, not raw audio.
          If Gemini is configured, your query and recent conversation text are sent to Gemini for intent understanding.
        </aside>

        <section className="conversation-panel" aria-label="Assistant conversation" aria-live="polite">
          {!messages.length && (
            <div className="assistant-greeting">
              <span className="assistant-mini-icon"><AudioLines size={19} aria-hidden="true" /></span>
              <p>{LANGUAGE_GREETING[language]}</p>
            </div>
          )}
          {messages.map((message, index) => (
            <article className={`conversation-message ${message.role}`} key={`${message.role}-${index}`}>
              <span className="message-label">{message.role === 'user' ? 'YOU' : 'ACCESSABLE'}</span>
              <p>{message.content}</p>
              {message.role === 'assistant' && (
                <>
                  {message.mode === 'sample_fallback' && (
                    <p className="assistant-notice" role="note">{message.notice}</p>
                  )}
                  <div className="response-actions">
                    <button className="response-action-button" type="button" onClick={() => readAloud(message.content)}>
                      <Volume2 size={15} aria-hidden="true" /> Read aloud
                    </button>
                    <button className="response-action-button" type="button" onClick={stopSpeaking}>
                      <VolumeX size={15} aria-hidden="true" /> Stop speech
                    </button>
                  </div>
                  {message.places?.length > 0 && (
                    <div className="assistant-place-results">
                      {message.places.map((place) => <PlaceCard key={place.id} place={place} />)}
                    </div>
                  )}
                </>
              )}
            </article>
          ))}
        </section>

        <section className="voice-controls" aria-labelledby="request-title">
          <div className="voice-controls-heading">
            <div>
              <span className="section-kicker">YOUR REQUEST</span>
              <h2 id="request-title">How can I help?</h2>
            </div>
            <label className="voice-language">
              <span>Speech language</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option value="en-IN">Indian English</option>
                <option value="hi-IN">Hindi (हिन्दी)</option>
                <option value="te-IN">Telugu (తెలుగు)</option>
              </select>
            </label>
          </div>

          <div className="microphone-row">
            {isListening ? (
              <button className="button button-stop-listening" type="button" onClick={stopListening}>
                <MicOff size={17} aria-hidden="true" /> Stop listening
              </button>
            ) : (
              <button
                className="button button-primary"
                type="button"
                onClick={startListening}
                aria-label={recognitionSupported ? 'Start voice input' : 'Voice input unavailable; use text input'}
              >
                <Mic size={17} aria-hidden="true" /> {recognitionSupported ? 'Start voice input' : 'Voice input unavailable'}
              </button>
            )}
            <span className="listening-state" role="status">
              {isListening ? 'Listening. Speak now, then review the transcript.' : 'You can edit any recognized words before sending.'}
            </span>
          </div>

          <form className="assistant-query-form" onSubmit={submitQuery}>
            <label htmlFor="assistant-input">Request text</label>
            <textarea
              id="assistant-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="For example: Find a wheelchair-accessible hospital in Hyderabad."
              maxLength={1000}
              rows={3}
            />
            <div className="query-form-footer">
              <span>{draft.length}/1000 characters</span>
              <button className="button button-primary" type="submit" disabled={isSubmitting || !draft.trim()}>
                <Send size={16} aria-hidden="true" /> {isSubmitting ? 'Checking sample places…' : 'Send request'}
              </button>
            </div>
          </form>

          {voiceError && (
            <div className="voice-error" role="alert">
              <p>{voiceError}</p>
              {recognitionSupported && !isListening && (
                <button className="retry-voice-button" type="button" onClick={startListening}>Retry microphone</button>
              )}
            </div>
          )}
          {requestError && <p className="auth-error" role="alert">{requestError}</p>}
          {speechNotice && <p className="speech-notice" role="status">{speechNotice}</p>}
        </section>

        <p className="voice-sample-caution">
          Recommendations use fictional, unverified sample places. Do not rely on them for real-world travel planning.
        </p>
      </main>
    </div>
  )
}

export default VoiceAssistantPage
