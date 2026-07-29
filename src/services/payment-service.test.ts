import test from 'node:test';
import assert from 'node:assert/strict';
import type postgres from 'postgres';
import { PaymentService } from './payment-service.js';
import { PaymentRepository } from '../repositories/payment-repository.js';
import { LoanRepository } from '../repositories/loan-repository.js';
import { AppError } from '../shared/errors.js';

const transaction = {} as postgres.TransactionSql;

interface PaymentState {
  installmentStatus: 'pending' | 'paid';
  payment:
    | {
        id: string;
        installment_id: string;
        amount: number;
      }
    | undefined;
  loanStatus: 'pending_review' | 'approved' | 'rejected' | 'paid';
}

function createRepositories(
  options: {
    failLoanUpdate?: boolean;
    loanStatus?: PaymentState['loanStatus'];
  } = {},
) {
  const state: PaymentState = {
    installmentStatus: 'pending',
    payment: undefined,
    loanStatus: options.loanStatus ?? 'approved',
  };
  let insertedPayments = 0;
  let lockRequests = 0;

  const paymentRepository = {
    async withTransaction<T>(
      operation: (repository: PaymentRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      const snapshot = structuredClone(state);

      try {
        return await operation(this as unknown as PaymentRepository, transaction);
      } catch (error) {
        Object.assign(state, snapshot);
        throw error;
      }
    },
    async findInstallmentForUser(_installmentId: string, _userId: string, lockForPayment: boolean) {
      if (lockForPayment) {
        lockRequests += 1;
      }

      return {
        id: 'installment-1',
        loan_id: 'loan-1',
        user_id: 'user-1',
        amount: '105.00',
        status: state.installmentStatus,
        loan_status: state.loanStatus,
      };
    },
    async markInstallmentPaidIfUnpaid() {
      if (state.installmentStatus === 'paid') {
        return undefined;
      }

      state.installmentStatus = 'paid';
      return {
        id: 'installment-1',
        loan_id: 'loan-1',
        amount: '105.00',
        status: 'paid',
      };
    },
    async createPayment(installmentId: string, amount: number) {
      if (state.payment) {
        return undefined;
      }

      insertedPayments += 1;
      state.payment = {
        id: 'payment-1',
        installment_id: installmentId,
        amount,
      };
      return state.payment;
    },
    async findByInstallmentId() {
      return state.payment;
    },
  } as unknown as PaymentRepository;

  const loanRepository = {
    withDatabase() {
      return this as unknown as LoanRepository;
    },
    async markAsPaidIfComplete() {
      if (options.failLoanUpdate) {
        throw new Error('loan update failed');
      }

      if (state.loanStatus === 'paid') {
        return undefined;
      }

      state.loanStatus = 'paid';
      return { id: 'loan-1', status: 'paid' };
    },
    async findById() {
      return { id: 'loan-1', status: state.loanStatus };
    },
  } as unknown as LoanRepository;

  return {
    state,
    paymentRepository,
    loanRepository,
    getInsertedPayments: () => insertedPayments,
    getLockRequests: () => lockRequests,
  };
}

test('paying the same installment twice is idempotent', async () => {
  const repositories = createRepositories();
  const service = new PaymentService(
    repositories.paymentRepository,
    repositories.loanRepository,
  );

  const firstResult = await service.payInstallment('installment-1', 'user-1');
  const secondResult = await service.payInstallment('installment-1', 'user-1');

  assert.deepEqual(secondResult.payment, firstResult.payment);
  assert.equal(secondResult.installment.status, 'paid');
  assert.equal(secondResult.loan?.status, 'paid');
  assert.equal(repositories.getInsertedPayments(), 1);
  assert.equal(repositories.getLockRequests(), 2);
});

test('rolls back installment and payment changes when completing the loan fails', async () => {
  const repositories = createRepositories({ failLoanUpdate: true });
  const service = new PaymentService(
    repositories.paymentRepository,
    repositories.loanRepository,
  );

  await assert.rejects(
    service.payInstallment('installment-1', 'user-1'),
    /loan update failed/,
  );

  assert.equal(repositories.state.installmentStatus, 'pending');
  assert.equal(repositories.state.payment, undefined);
  assert.equal(repositories.state.loanStatus, 'approved');
});

test('does not pay installments from pending or rejected loans', async () => {
  for (const loanStatus of ['pending_review', 'rejected'] as const) {
    const repositories = createRepositories({ loanStatus });
    const service = new PaymentService(
      repositories.paymentRepository,
      repositories.loanRepository,
    );

    await assert.rejects(
      service.payInstallment('installment-1', 'user-1'),
      (error: unknown) =>
        error instanceof AppError &&
        error.statusCode === 409 &&
        error.code === 'LOAN_NOT_PAYABLE',
    );

    assert.equal(repositories.state.installmentStatus, 'pending');
    assert.equal(repositories.state.payment, undefined);
  }
});
