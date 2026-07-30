import { api } from './api'

export type UserRole = 'user' | 'admin'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  cpf?: string
  monthly_income?: number | string
  credit_score?: number
  created_at?: string
}

export interface UserProfile extends AuthUser {
  cpf: string
  monthly_income: string
  credit_score: number
  created_at: string
}

export interface AuthSession {
  token: string
  user: AuthUser
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
  cpf: string
  monthlyIncome: number
  creditScore: number
}

export async function login(payload: LoginPayload) {
  const { data } = await api.post<AuthSession>('/auth/login', payload)
  return data
}

export async function register(payload: RegisterPayload) {
  const { data } = await api.post<{ user: UserProfile }>('/users', payload)
  return data.user
}

export async function getMe() {
  const { data } = await api.get<{ user: UserProfile }>('/me')
  return data.user
}
