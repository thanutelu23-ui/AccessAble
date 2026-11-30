import { useState } from 'react'
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader.jsx'
import { useAuth } from '../auth/context.js'

function AuthPage({ isRegister = false }) {
  const { isLoading, login, register, user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const requestedPath = location.state?.from?.pathname
  const destination = typeof requestedPath === 'string'
    && requestedPath.startsWith('/')
    && !requestedPath.startsWith('//')
    ? `${requestedPath}${location.state.from.search ?? ''}${location.state.from.hash ?? ''}`
    : '/dashboard'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (isLoading) {
    return <main className="auth-loading" aria-live="polite">Checking your sign-in…</main>
  }
  if (user) {
    return <Navigate to={destination} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const credentials = isRegister
        ? { full_name: fullName, email, password }
        : { email, password }
      if (isRegister) {
        await register(credentials)
      } else {
        await login(credentials)
      }
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Sign-in failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="app-shell auth-shell">
      <a className="skip-link" href="#auth-form">Skip to sign-in form</a>
      <SiteHeader />
      <main className="auth-main" id="main-content">
        <Link className="back-link" to="/"><ArrowLeft size={16} /> Back to home</Link>
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-card-icon"><ShieldCheck size={23} aria-hidden="true" /></div>
          <span className="section-kicker">{isRegister ? 'YOUR JOURNEY STARTS HERE' : 'WELCOME BACK'}</span>
          <h1 id="auth-title">{isRegister ? 'Create your account' : 'Sign in to AccessAble'}</h1>
          <p className="auth-intro">
            {isRegister
              ? 'Create an account to keep your AccessAble profile ready for future visits.'
              : 'Sign in to continue to your AccessAble space.'}
          </p>

          <form id="auth-form" className="auth-form" onSubmit={handleSubmit} tabIndex={-1}>
            {isRegister && (
              <label>
                <span>Full name</span>
                <input
                  type="text"
                  name="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                  minLength={1}
                  maxLength={120}
                  required
                />
              </label>
            )}
            <label>
              <span>Email address</span>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                minLength={isRegister ? 8 : 1}
                maxLength={128}
                required
                aria-describedby={isRegister ? 'password-hint' : undefined}
              />
              {isRegister && <small id="password-hint">Use at least 8 characters.</small>}
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? (isRegister ? 'Creating account…' : 'Signing in…')
                : (isRegister ? 'Create account' : 'Sign in')}
              {!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to AccessAble?'}
            {' '}
            <Link to={isRegister ? '/login' : '/register'} state={location.state}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </section>
        <p className="auth-privacy-note">
          Your password is securely hashed before it is stored. Your sign-in token stays in this browser session.
        </p>
      </main>
    </div>
  )
}

export default AuthPage
