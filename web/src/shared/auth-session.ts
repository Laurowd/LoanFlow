export const authStorageKey = 'loanflow.auth'

export type AuthFailureCode = 'TOKEN_INVALID' | 'TOKEN_NOT_PROVIDED'

export interface StoredSession<TUser> {
  token: string
  user: TUser
}

type InvalidationListener = (code: AuthFailureCode) => void
type StoredSessionChangeListener = (session: StoredSession<unknown> | null) => void

const invalidationListeners = new Set<InvalidationListener>()
const storedSessionChangeListeners = new Set<StoredSessionChangeListener>()
let sessionInvalidated = false
let activeToken: string | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseStoredSession<TUser>(rawSession: string | null): StoredSession<TUser> | null {
  if (!rawSession) {
    return null
  }

  try {
    const session: unknown = JSON.parse(rawSession)

    if (
      !isRecord(session) ||
      typeof session.token !== 'string' ||
      session.token.length === 0 ||
      !isRecord(session.user)
    ) {
      return null
    }

    return session as unknown as StoredSession<TUser>
  } catch {
    return null
  }
}

export function readStoredSession<TUser>(): StoredSession<TUser> | null {
  if (typeof window === 'undefined') {
    return null
  }

  const rawSession = window.localStorage.getItem(authStorageKey)
  const session = parseStoredSession<TUser>(rawSession)

  if (rawSession && !session) {
    window.localStorage.removeItem(authStorageKey)
  }

  return session
}

export function activateStoredSession(session: StoredSession<unknown> | null) {
  activeToken = session?.token ?? null
}

export function writeStoredSession<TUser>(session: StoredSession<TUser>) {
  if (typeof window === 'undefined') {
    return
  }

  activateStoredSession(session)
  window.localStorage.setItem(authStorageKey, JSON.stringify(session))
  sessionInvalidated = false
}

export function clearStoredSession() {
  activateStoredSession(null)

  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(authStorageKey)
  }
}

export function getActiveToken() {
  return activeToken
}

export function isAuthFailureCode(code: unknown): code is AuthFailureCode {
  return code === 'TOKEN_INVALID' || code === 'TOKEN_NOT_PROVIDED'
}

export function invalidateStoredSession(code: AuthFailureCode) {
  if (sessionInvalidated) {
    return
  }

  sessionInvalidated = true
  clearStoredSession()
  invalidationListeners.forEach((listener) => listener(code))
}

export function onSessionInvalidated(listener: InvalidationListener) {
  invalidationListeners.add(listener)
  return () => invalidationListeners.delete(listener)
}

export function onStoredSessionChanged(listener: StoredSessionChangeListener) {
  storedSessionChangeListeners.add(listener)
  return () => storedSessionChangeListeners.delete(listener)
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (
      event.storageArea !== window.localStorage ||
      (event.key !== authStorageKey && event.key !== null)
    ) {
      return
    }

    const session = parseStoredSession<unknown>(event.newValue)
    activateStoredSession(session)

    if (session) {
      sessionInvalidated = false
    }

    storedSessionChangeListeners.forEach((listener) => listener(session))
  })
}
