import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/context.js'

function RequireAuth({ children, adminOnly = false }) {
  const { isLoading, token, user } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <main className="auth-loading" aria-live="polite">Checking your sign-in…</main>
  }
  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if (adminOnly && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }
  return children
}

export default RequireAuth
