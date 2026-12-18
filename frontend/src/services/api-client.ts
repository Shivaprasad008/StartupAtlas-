const PRODUCTION_API_URL = 'https://startupatlas-duvf.onrender.com/api/v1'

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production' ? PRODUCTION_API_URL : 'http://localhost:8001/api/v1')

export async function apiClient<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
  
  const headers = new Headers(options.headers || {})
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const config: RequestInit = {
    ...options,
    headers,
  }

  try {
    const res = await fetch(url, config)
    if (!res.ok) {
      let errorMsg = `API request failed with status ${res.status}`
      try {
        const errorData = await res.json()
        errorMsg = errorData.detail || errorData.error || errorMsg
      } catch (_) {
        // ignore JSON parse error on non-JSON response
      }
      throw new Error(errorMsg)
    }
    return (await res.json()) as T
  } catch (err: unknown) {
    console.error(`API Error on ${url}:`, err)
    throw err
  }
}
