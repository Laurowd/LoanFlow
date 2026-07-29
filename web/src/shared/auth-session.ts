export const authStorageKey = 'loanflow.auth'

export type AuthFailureCode = 'TOKEN_INVALID' | 'TOKEN_NOT_PROVIDED'

interface StoredSession<TUser> {
  token: string
  user: TUser
}

type InvalidationListener = (code: AuthFailureCode) => void

const invalidationListeners = new Set<InvalidationListener>()
let sessionInvalidated = false

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readStoredSession<TUser>(): StoredSession<TUser> | null {
  if (typeof window === 'undefined') {
    return null
  }

  const rawSession = window.localStorage.getItem(authStorageKey)

  if (!rawSession) {
    return null
  }

  try {
    const session: unknown = JSON.parse(rawSession)

    if (
      !isRecord(session)
      || typeof session.token !== 'string'
      || session.token.length === 0
      || !isRecord(session.user)
    ) {
      window.localStorage.removeItem(authStorageKey)
      return null
    }

    return session as unknown as StoredSession<TUser>
  } catch {
    window.localStorage.removeItem(authStorageKey)
    return null
  }
}

export function writeStoredSession<TUser>(session: StoredSession<TUser>) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(authStorageKey, JSON.stringify(session))
  sessionInvalidated = false
}

export function clearStoredSession() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(authStorageKey)
  }
}

export function getStoredToken() {
  return readStoredSession<unknown>()?.token ?? null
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
