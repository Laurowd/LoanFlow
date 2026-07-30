import { api } from './api'

export type LoanStatus =
  'pending_review' | 'auto_approved' | 'approved' | 'rejected' | 'active' | 'paid'
export type InstallmentStatus = 'pending' | 'paid' | 'overdue'

export interface Loan {
  id: string
  user_id: string
  amount: number | string
  interest_rate: number | string
  installments: number | string
  installment_value: number | string
  total_payable: number | string
  status: LoanStatus
  decision_reason?: string | null
  reviewed_by?: string | null
  reviewed_at?: string | null
  created_at: string
  updated_at?: string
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
  amount: number | string
  status: InstallmentStatus
  paid_at?: string | null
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

export async function simulateLoan(payload: LoanPayload) {
  const { data } = await api.post<LoanSimulation>('/loans/simulate', payload)
  return data
}

export async function requestLoan(payload: LoanPayload) {
  const { data } = await api.post<{
    loan: Loan
    installments: Installment[]
    decision: ApprovalDecision
  }>('/loans', payload)
  return data
}

export async function getMyLoans() {
  const { data } = await api.get<{ loans: Loan[] }>('/loans/my')
  return data.loans
}

export async function getLoan(id: string) {
  const { data } = await api.get<LoanDetails>(`/loans/${id}`)
  return data
}

export async function payInstallment(id: string) {
  const { data } = await api.post<{ payment: unknown; installment: Installment; loan: Loan }>(
    `/installments/${id}/pay`,
  )
  return data
}

export async function getAdminLoans(status?: string) {
  const { data } = await api.get<{ loans: Loan[] }>('/admin/loans', {
    params: status ? { status } : {},
  })
  return data.loans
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
