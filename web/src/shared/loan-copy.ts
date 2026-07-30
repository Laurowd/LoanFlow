const decisionReasonCopy: Record<string, string> = {
  'Loan matched automatic approval criteria.':
    'Proposta aprovada automaticamente pelos critérios de crédito.',
  'Loan requires manual admin review.': 'Proposta encaminhada para análise manual.',
}

export function formatDecisionReason(reason?: string | null, status?: string) {
  if (!reason) {
    return 'Sem observações registradas.'
  }

  if (status === 'approved' && reason === 'Loan requires manual admin review.') {
    return 'Proposta aprovada após análise manual.'
  }

  return decisionReasonCopy[reason] ?? reason
}
