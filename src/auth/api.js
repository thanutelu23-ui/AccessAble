const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest(path, { body, formData, token, method } = {}) {
  let response
  const isMultipart = formData instanceof FormData
  const requestBody = isMultipart ? formData : body
  try {
    response = await fetch(`${API_BASE}/api/v1${path}`, {
      method: method ?? (requestBody ? 'POST' : 'GET'),
      headers: {
        ...(body && !isMultipart ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(requestBody ? { body: isMultipart ? formData : JSON.stringify(body) } : {}),
    })
  } catch {
    throw new ApiError('Unable to connect to AccessAble. Check that the API is running and try again.', 0)
  }

  let result
  try {
    result = await response.json()
  } catch {
    throw new ApiError('The API returned an unreadable response. Please try again.', response.status)
  }

  if (!response.ok) {
    const detail = Array.isArray(result.detail)
      ? result.detail.map((issue) => issue.msg).join(' ')
      : result.detail
    throw new ApiError(
      typeof detail === 'string' ? detail : 'The request could not be completed.',
      response.status,
    )
  }
  return result
}

export async function apiBlob(path, { token } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}/api/v1${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  } catch {
    throw new ApiError('Unable to connect to AccessAble. Check that the API is running and try again.', 0)
  }

  if (!response.ok) {
    let result
    try {
      result = await response.json()
    } catch {
      throw new ApiError('The API returned an unreadable response. Please try again.', response.status)
    }
    throw new ApiError(
      typeof result.detail === 'string' ? result.detail : 'The request could not be completed.',
      response.status,
    )
  }
  return response.blob()
}

export const authRequest = apiRequest
