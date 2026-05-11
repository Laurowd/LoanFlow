import axios, { AxiosError } from 'axios'

const storageKey = 'loanflow.auth'

interface ErrorPayload {
  message?: string
  code?: string
}

interface StoredSession {
  token?: string
}

function getStoredToken() {
  if (typeof window === 'undefined') {
    return null
  }

  const rawSession = window.localStorage.getItem(storageKey)

  if (!rawSession) {
    return null
  }

  try {
    return (JSON.parse(rawSession) as StoredSession).token ?? null
  } catch {
    return null
  }
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3333',
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  const token = getStoredToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ErrorPayload>) => {
    const message = error.response?.data?.message ?? error.message ?? 'Unexpected API error'
    return Promise.reject(new Error(message))
  },
)
