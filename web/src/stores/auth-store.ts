import { defineStore } from 'pinia'
import {
  getMe,
  login as loginRequest,
  type AuthSession,
  type AuthUser,
  type LoginPayload,
} from '../services/auth-service'

interface AuthState {
  token: string | null
  user: AuthUser | null
  restored: boolean
}

const storageKey = 'loanflow.auth'

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') {
    return null
  }

  const rawSession = window.localStorage.getItem(storageKey)

  if (!rawSession) {
    return null
  }

  try {
    return JSON.parse(rawSession) as AuthSession
  } catch {
    window.localStorage.removeItem(storageKey)
    return null
  }
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    token: null,
    user: null,
    restored: false,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token && state.user),
  },
  actions: {
    restoreSession() {
      if (this.restored) {
        return
      }

      const session = readStoredSession()
      this.token = session?.token ?? null
      this.user = session?.user ?? null
      this.restored = true
    },
    persistSession() {
      if (typeof window === 'undefined') {
        return
      }

      if (!this.token || !this.user) {
        window.localStorage.removeItem(storageKey)
        return
      }

      window.localStorage.setItem(storageKey, JSON.stringify({ token: this.token, user: this.user }))
    },
    async login(payload: LoginPayload) {
      const session = await loginRequest(payload)
      this.token = session.token
      this.user = session.user
      this.restored = true
      this.persistSession()
      return session
    },
    async refreshProfile() {
      if (!this.token) {
        return null
      }

      const user = await getMe()
      this.user = { ...this.user, ...user }
      this.persistSession()
      return user
    },
    logout() {
      this.token = null
      this.user = null
      this.restored = true
      this.persistSession()
    },
  },
})
