import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, authRequest } from './api.js'
import { AuthContext } from './context.js'

const TOKEN_KEY = 'accessable_access_token'

function readStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken)
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(readStoredToken()))
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!token) {
      return undefined
    }

    let active = true
    authRequest('/auth/me', { token })
      .then((currentUser) => {
        if (active) {
          setUser(currentUser)
          setAuthError('')
        }
      })
      .catch((error) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) {
          try {
            sessionStorage.removeItem(TOKEN_KEY)
          } catch {
            setAuthError('Could not clear the expired sign-in session in this browser.')
          }
          setToken(null)
          setUser(null)
        } else {
          setAuthError(error.message)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  const authenticate = useCallback(async (endpoint, credentials) => {
    const result = await authRequest(endpoint, { body: credentials })
    try {
      sessionStorage.setItem(TOKEN_KEY, result.access_token)
    } catch {
      throw new Error('This browser could not save your sign-in session. Check browser storage settings and try again.')
    }
    setToken(result.access_token)
    setUser(result.user)
    setAuthError('')
    return result.user
  }, [])

  const login = useCallback((credentials) => authenticate('/auth/login', credentials), [authenticate])
  const register = useCallback((details) => authenticate('/auth/register', details), [authenticate])

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      setAuthError('Could not clear the sign-in session in this browser.')
      return
    }
    setToken(null)
    setUser(null)
    setAuthError('')
  }, [])

  const value = useMemo(
    () => ({ user, token, isLoading, authError, login, register, logout }),
    [user, token, isLoading, authError, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthProvider }
