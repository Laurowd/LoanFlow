import type { TestUser } from './commands'

export const apiUrl = 'http://localhost:3333'

export const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  'access-control-allow-headers': 'Content-Type, Authorization',
}

export const customer: TestUser = {
  id: 'user-cypress',
  name: 'Cliente Cypress',
  email: 'cliente@loanflow.dev',
  role: 'user',
  cpf: '12345678901',
  monthly_income: 4200,
  credit_score: 690,
}

export const admin: TestUser = {
  id: 'admin-cypress',
  name: 'Admin Cypress',
  email: 'admin@loanflow.dev',
  role: 'admin',
}

export interface TestLoan {
  id: string
  user_id: string
  amount: number
  interest_rate: number
  installments: number
  installment_value: number
  total_payable: number
  status: 'pending_review' | 'auto_approved' | 'approved' | 'rejected' | 'active' | 'paid'
  decision_reason: string
  created_at: string
  updated_at: string
  user_name?: string
  user_email?: string
  user_monthly_income?: number
  user_credit_score?: number
}

export interface TestInstallment {
  id: string
  loan_id: string
  installment_number: number
  due_date: string
  amount: number
  status: 'pending' | 'paid'
  paid_at?: string | null
}

export function makeLoan(overrides: Partial<TestLoan> = {}): TestLoan {
  return {
    id: 'loan-cypress',
    user_id: customer.id,
    amount: 3500,
    interest_rate: 5,
    installments: 8,
    installment_value: 459.38,
    total_payable: 3675,
    status: 'auto_approved',
    decision_reason: 'Approved automatically by the credit policy',
    created_at: '2026-07-10T12:00:00.000Z',
    updated_at: '2026-07-10T12:00:00.000Z',
    ...overrides,
  }
}

export function makeInstallment(overrides: Partial<TestInstallment> = {}): TestInstallment {
  return {
    id: 'installment-1',
    loan_id: 'loan-cypress',
    installment_number: 1,
    due_date: '2026-08-10T12:00:00.000Z',
    amount: 459.38,
    status: 'pending',
    paid_at: null,
    ...overrides,
  }
}

export function response(body: unknown, statusCode = 200) {
  return { statusCode, headers: corsHeaders, body }
}
