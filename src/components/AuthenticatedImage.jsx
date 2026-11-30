import { useEffect, useState } from 'react'
import { ApiError, apiBlob } from '../auth/api.js'

function AuthenticatedImage({ path, token, alt, className = '' }) {
  const [source, setSource] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    apiBlob(path, { token })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        if (active) setSource(objectUrl)
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError instanceof ApiError
            ? requestError.message
            : 'Could not load the uploaded image.')
        }
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path, token])

  if (error) return <p className="image-load-error" role="alert">{error}</p>
  if (!source) return <p className="image-loading" role="status">Loading image…</p>
  return <img className={className} src={source} alt={alt} />
}

export default AuthenticatedImage
