import type { UserRole } from '../services/auth-service'

interface DemoCredentials {
  email: string
  password: string
}

const credentials: Record<UserRole, DemoCredentials> = {
  user: {
    email: import.meta.env.VITE_DEMO_USER_EMAIL ?? '',
    password: import.meta.env.VITE_DEMO_USER_PASSWORD ?? '',
  },
  admin: {
    email: import.meta.env.VITE_DEMO_ADMIN_EMAIL ?? '',
    password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD ?? '',
  },
}

const hasCredentials = Object.values(credentials).every(({ email, password }) => email && password)

export const demoAccess = {
  enabled: import.meta.env.VITE_DEMO_MODE === 'true' && hasCredentials,
  credentials,
}
