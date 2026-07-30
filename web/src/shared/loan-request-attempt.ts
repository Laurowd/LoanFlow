export interface StoredLoanRequestAttempt {
  userId: string
  amount: number
  installments: number
  idempotencyKey: string
  createdLoanId?: string
}

const storagePrefix = 'loanflow.loan-request-attempt'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function storageKey(userId: string) {
  return `${storagePrefix}:${userId}`
}

function isStoredAttempt(value: unknown, userId: string): value is StoredLoanRequestAttempt {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const attempt = value as Partial<StoredLoanRequestAttempt>

  return (
    attempt.userId === userId &&
    typeof attempt.amount === 'number' &&
    Number.isFinite(attempt.amount) &&
    attempt.amount >= 100 &&
    attempt.amount <= 1_000_000 &&
    typeof attempt.installments === 'number' &&
    Number.isInteger(attempt.installments) &&
    attempt.installments >= 1 &&
    attempt.installments <= 36 &&
    typeof attempt.idempotencyKey === 'string' &&
    uuidPattern.test(attempt.idempotencyKey) &&
    (attempt.createdLoanId === undefined ||
      (typeof attempt.createdLoanId === 'string' && attempt.createdLoanId.length > 0))
  )
}

export function readLoanRequestAttempt(userId: string): StoredLoanRequestAttempt | null {
  if (typeof window === 'undefined' || !userId) {
    return null
  }

  const key = storageKey(userId)

  try {
    const rawAttempt = window.sessionStorage.getItem(key)

    if (!rawAttempt) {
      return null
    }

    const attempt: unknown = JSON.parse(rawAttempt)

    if (!isStoredAttempt(attempt, userId)) {
      window.sessionStorage.removeItem(key)
      return null
    }

    return attempt
  } catch {
    window.sessionStorage.removeItem(key)
    return null
  }
}

export function writeLoanRequestAttempt(attempt: StoredLoanRequestAttempt) {
  if (typeof window === 'undefined') {
    return false
  }

  try {
    window.sessionStorage.setItem(storageKey(attempt.userId), JSON.stringify(attempt))
    return true
  } catch {
    return false
  }
}

export function clearLoanRequestAttempt(userId: string) {
  if (typeof window === 'undefined' || !userId) {
    return
  }

  window.sessionStorage.removeItem(storageKey(userId))
}
