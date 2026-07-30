import { api } from './api'

export type LoanStatus =
  'pending_review' | 'auto_approved' | 'approved' | 'rejected' | 'active' | 'paid'
export type InstallmentStatus = 'pending' | 'paid' | 'overdue'

export interface Loan {
  id: string
  user_id: string
  amount: string
  interest_rate: string
  installments: number
  installment_value: string
  total_payable: string
  status: LoanStatus
  decision_reason: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
  user_name?: string
  user_email?: string
  user_cpf?: string
  user_monthly_income?: number | string
  user_credit_score?: number | string
}

export interface Installment {
  id: string
  loan_id: string
  installment_number: number
  due_date: string
  amount: string
  status: InstallmentStatus
  paid_at: string | null
  created_at: string
}

export interface Payment {
  id: string
  installment_id: string
  amount: string
  paid_at: string
  created_at: string
}

export interface ApprovalDecision {
  approved: boolean
  status: LoanStatus
  reason: string
  incomeCommitment: number
}

export interface LoanSimulation {
  amount: number
  installments: number
  interestRate: number
  totalPayable: number
  installmentValue: number
  decision: ApprovalDecision
}

export interface LoanPayload {
  amount: number
  installments: number
}

export interface LoanDetails {
  loan: Loan
  installments: Installment[]
}

export interface LoanListPage {
  loans: Loan[]
  nextCursor: string | null
}

export interface LoanPageOptions {
  cursor?: string | null
  limit?: number
}

export interface AdminLoanPageOptions extends LoanPageOptions {
  status?: LoanStatus
}

async function getLoanPage(
  url: string,
  { cursor = null, limit = 25, ...params }: AdminLoanPageOptions = {},
) {
  const normalizedLimit = Math.min(100, Math.max(1, Math.trunc(limit)))
  const { data } = await api.get<LoanListPage>(url, {
    params: {
      ...params,
      limit: normalizedLimit,
      ...(cursor ? { cursor } : {}),
    },
  })

  if (data.nextCursor && data.nextCursor === cursor) {
    throw new Error('A paginação de empréstimos retornou um cursor repetido.')
  }

  return data
}

export async function simulateLoan(payload: LoanPayload) {
  const { data } = await api.post<LoanSimulation>('/loans/simulate', payload)
  return data
}

export async function requestLoan(payload: LoanPayload, idempotencyKey: string) {
  const { data } = await api.post<{
    loan: Loan
    installments: Installment[]
    decision: ApprovalDecision
    replayed: boolean
  }>('/loans', payload, {
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  })
  return data
}

export async function getMyLoans(options: LoanPageOptions = {}) {
  return await getLoanPage('/loans/my', options)
}

export async function getLoan(id: string) {
  const { data } = await api.get<LoanDetails>(`/loans/${id}`)
  return data
}

export async function payInstallment(id: string) {
  const { data } = await api.post<{ payment: Payment; installment: Installment; loan: Loan }>(
    `/installments/${id}/pay`,
  )
  return data
}

export async function getAdminLoans(options: AdminLoanPageOptions = {}) {
  return await getLoanPage('/admin/loans', options)
}

export async function getAdminLoan(id: string) {
  const { data } = await api.get<LoanDetails>(`/admin/loans/${id}`)
  return data
}

export async function approveLoan(id: string) {
  const { data } = await api.patch<LoanDetails>(`/admin/loans/${id}/approve`)
  return data
}

export async function rejectLoan(id: string, reason: string) {
  const { data } = await api.patch<{ loan: Loan }>(`/admin/loans/${id}/reject`, { reason })
  return data.loan
}
