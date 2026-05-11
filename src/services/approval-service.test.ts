import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLoanApproval } from './approval-service.js';

test('auto approves low-risk loan requests', () => {
  const result = evaluateLoanApproval({
    amount: 3000,
    installmentValue: 300,
    monthlyIncome: 4000,
    creditScore: 720,
  });

  assert.equal(result.approved, true);
  assert.equal(result.status, 'auto_approved');
});

test('sends risky loan requests to manual review', () => {
  const result = evaluateLoanApproval({
    amount: 9000,
    installmentValue: 1200,
    monthlyIncome: 3000,
    creditScore: 610,
  });

  assert.equal(result.approved, false);
  assert.equal(result.status, 'pending_review');
});
