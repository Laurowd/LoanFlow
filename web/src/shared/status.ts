import type { InstallmentStatus, LoanStatus } from '../services/loan-service'

export type ProductStatus = LoanStatus | InstallmentStatus
export type StatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger'

const labels: Record<ProductStatus, string> = {
  pending_review: 'Em revisão',
  auto_approved: 'Aprovado automaticamente',
  approved: 'Aprovado',
  active: 'Ativo',
  paid: 'Quitado',
  rejected: 'Rejeitado',
  pending: 'Pendente',
  overdue: 'Em atraso',
}

const tones: Record<ProductStatus, StatusTone> = {
  pending_review: 'warning',
  auto_approved: 'success',
  approved: 'success',
  active: 'info',
  paid: 'success',
  rejected: 'danger',
  pending: 'neutral',
  overdue: 'danger',
}

export function getStatusLabel(status: string) {
  return labels[status as ProductStatus] ?? status
}

export function getStatusTone(status: string) {
  return tones[status as ProductStatus] ?? 'neutral'
}

export function isOpenLoan(status: LoanStatus) {
  return !['rejected', 'paid'].includes(status)
}

export function isApprovedLoan(status: LoanStatus) {
  return ['auto_approved', 'approved', 'active'].includes(status)
}
