import type { TestUser } from './commands'

export const apiUrl = 'http://localhost:3333'

export const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  'access-control-allow-headers': 'Content-Type, Authorization, Idempotency-Key',
}

export const customer: TestUser = {
  id: '00000000-0000-4000-8000-000000000101',
  name: 'Cliente Cypress',
  email: 'cliente@loanflow.dev',
  role: 'user',
  cpf: '12345678901',
  monthly_income: '4200.00',
  credit_score: 690,
  created_at: '2026-07-01T12:00:00.000Z',
}

export const admin: TestUser = {
  id: '00000000-0000-4000-8000-000000000201',
  name: 'Admin Cypress',
  email: 'admin@loanflow.dev',
  role: 'admin',
}

export interface TestLoan {
  id: string
  user_id: string
  amount: string
  interest_rate: string
  installments: number
  installment_value: string
  total_payable: string
  status: 'pending_review' | 'auto_approved' | 'approved' | 'rejected' | 'active' | 'paid'
  decision_reason: string
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
  user_name?: string
  user_email?: string
  user_cpf?: string
  user_monthly_income?: string
  user_credit_score?: number
}

export interface TestInstallment {
  id: string
  loan_id: string
  installment_number: number
  due_date: string
  amount: string
  status: 'pending' | 'paid' | 'overdue'
  paid_at: string | null
  created_at: string
}

type LoanOverrides = Partial<
  Omit<
    TestLoan,
    'amount' | 'interest_rate' | 'installment_value' | 'total_payable' | 'user_monthly_income'
  >
> & {
  amount?: number | string
  interest_rate?: number | string
  installment_value?: number | string
  total_payable?: number | string
  user_monthly_income?: number | string
}

type InstallmentOverrides = Partial<Omit<TestInstallment, 'amount'>> & {
  amount?: number | string
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function stableUuid(value: string) {
  if (uuidPattern.test(value)) {
    return value
  }

  let firstHash = 0x811c9dc5
  let secondHash = 0x9e3779b9

  for (const character of value) {
    firstHash = Math.imul(firstHash ^ character.charCodeAt(0), 0x01000193)
    secondHash = Math.imul(secondHash ^ character.charCodeAt(0), 0x85ebca6b)
  }

  const suffix = `${(firstHash >>> 0).toString(16).padStart(8, '0')}${(secondHash >>> 0)
    .toString(16)
    .padStart(8, '0')}`.slice(0, 12)

  return `00000000-0000-4000-8000-${suffix}`
}

function decimal(value: number | string) {
  return Number(value).toFixed(2)
}

export function makeLoan(overrides: LoanOverrides = {}): TestLoan {
  const loan = {
    id: 'loan-cypress',
    user_id: customer.id,
    amount: '3500.00',
    interest_rate: '5.00',
    installments: 8,
    installment_value: '459.38',
    total_payable: '3675.00',
    status: 'auto_approved',
    decision_reason: 'Loan matched automatic approval criteria.',
    reviewed_by: null,
    reviewed_at: null,
    created_at: '2026-07-10T12:00:00.000Z',
    updated_at: '2026-07-10T12:00:00.000Z',
    ...overrides,
  }

  return {
    ...loan,
    id: stableUuid(loan.id),
    user_id: stableUuid(loan.user_id),
    amount: decimal(loan.amount),
    interest_rate: decimal(loan.interest_rate),
    installment_value: decimal(loan.installment_value),
    total_payable: decimal(loan.total_payable),
    status: loan.status as TestLoan['status'],
    user_monthly_income:
      loan.user_monthly_income === undefined ? undefined : decimal(loan.user_monthly_income),
  }
}

export function makeInstallment(overrides: InstallmentOverrides = {}): TestInstallment {
  const installment = {
    id: 'installment-1',
    loan_id: 'loan-cypress',
    installment_number: 1,
    due_date: '2026-08-10',
    amount: '459.38',
    status: 'pending',
    paid_at: null,
    created_at: '2026-07-10T12:00:00.000Z',
    ...overrides,
  }

  return {
    ...installment,
    id: stableUuid(installment.id),
    loan_id: stableUuid(installment.loan_id),
    amount: decimal(installment.amount),
    status: installment.status as TestInstallment['status'],
  }
}

export function response(body: unknown, statusCode = 200) {
  let normalizedBody =
    typeof body === 'object' &&
    body !== null &&
    'loans' in body &&
    Array.isArray((body as { loans?: unknown }).loans) &&
    !('nextCursor' in body)
      ? { ...body, nextCursor: null }
      : body

  if (
    typeof normalizedBody === 'object' &&
    normalizedBody !== null &&
    'token' in normalizedBody &&
    typeof normalizedBody.token === 'string' &&
    'user' in normalizedBody &&
    typeof normalizedBody.user === 'object' &&
    normalizedBody.user !== null
  ) {
    const user = normalizedBody.user as TestUser
    normalizedBody = {
      ...normalizedBody,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    }
  }

  return { statusCode, headers: corsHeaders, body: normalizedBody }
}
