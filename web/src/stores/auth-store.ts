import { defineStore } from 'pinia'
import {
  getMe,
  login as loginRequest,
  type AuthUser,
  type LoginPayload,
} from '../services/auth-service'
import {
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
} from '../shared/auth-session'

interface AuthState {
  token: string | null
  user: AuthUser | null
  restored: boolean
  profileValidated: boolean
}

let profileRequest: { token: string; promise: Promise<AuthUser | null> } | null = null

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    token: null,
    user: null,
    restored: false,
    profileValidated: false,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token && state.user),
  },
  actions: {
    restoreSession() {
      if (this.restored) {
        return
      }

      const session = readStoredSession<AuthUser>()
      this.token = session?.token ?? null
      this.user = session?.user ?? null
      this.restored = true
      this.profileValidated = false
    },
    persistSession() {
      if (!this.token || !this.user) {
        clearStoredSession()
        return
      }

      writeStoredSession({ token: this.token, user: this.user })
    },
    async login(payload: LoginPayload) {
      const session = await loginRequest(payload)
      this.token = session.token
      this.user = session.user
      this.restored = true
      this.profileValidated = true
      this.persistSession()
      return session
    },
    async refreshProfile() {
      if (!this.token || !this.user) {
        return null
      }

      if (this.profileValidated) {
        return this.user
      }

      if (profileRequest?.token === this.token) {
        return profileRequest.promise
      }

      const requestedToken = this.token
      const promise = getMe()
        .then((user) => {
          if (this.token !== requestedToken) {
            return null
          }

          this.user = { ...this.user, ...user }
          this.profileValidated = true
          this.persistSession()
          return this.user
        })
        .finally(() => {
          if (profileRequest?.promise === promise) {
            profileRequest = null
          }
        })

      profileRequest = { token: requestedToken, promise }
      return promise
    },
    logout() {
      this.token = null
      this.user = null
      this.restored = true
      this.profileValidated = false
      profileRequest = null
      this.persistSession()
    },
  },
})
