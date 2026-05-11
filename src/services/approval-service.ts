export interface ApprovalInput {
  amount: number;
  installmentValue: number;
  monthlyIncome: number;
  creditScore: number;
}

export function evaluateLoanApproval(input: ApprovalInput) {
  const maxAutoApprovalAmount = 5000;
  const minimumScore = 650;
  const maxIncomeCommitment = 0.3;

  const incomeCommitment = input.installmentValue / input.monthlyIncome;
  const approved =
    input.amount <= maxAutoApprovalAmount &&
    input.creditScore >= minimumScore &&
    incomeCommitment <= maxIncomeCommitment;

  return {
    approved,
    status: approved ? 'auto_approved' : 'pending_review',
    reason: approved
      ? 'Loan matched automatic approval criteria.'
      : 'Loan requires manual admin review.',
    incomeCommitment,
  } as const;
}
