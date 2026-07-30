import test from 'node:test';
import assert from 'node:assert/strict';
import type postgres from 'postgres';
import {
  addMonthsClamped,
  LoanService,
  splitAmountIntoInstallments,
  toCivilDate,
} from './loan-service.js';
import {
  LoanRepository,
  type CreateInstallmentDTO,
  type CreateLoanDTO,
} from '../repositories/loan-repository.js';
import { UserRepository } from '../repositories/user-repository.js';
import { AppError } from '../shared/errors.js';

const transaction = {} as postgres.TransactionSql;

function createUserRepository() {
  return {
    async findById() {
      return {
        id: 'user-1',
        monthly_income: '10000.00',
        credit_score: 800,
      };
    },
  } as unknown as UserRepository;
}

test('splits the total into installments without losing or adding cents', () => {
  const amounts = splitAmountIntoInstallments(3675, 8);

  assert.deepEqual(amounts, [459.38, 459.38, 459.38, 459.38, 459.38, 459.38, 459.38, 459.34]);
  assert.equal(
    amounts.reduce((total, amount) => total + Math.round(amount * 100), 0),
    367_500,
  );
});

test('clamps monthly due dates to the last valid day without skipping a month', () => {
  const january31 = new Date(2025, 0, 31, 10, 30);
  const february = addMonthsClamped(january31, 1);
  const march = addMonthsClamped(january31, 2);
  const leapFebruary = addMonthsClamped(new Date(2024, 0, 31, 10, 30), 1);

  assert.deepEqual(
    [february.getFullYear(), february.getMonth(), february.getDate()],
    [2025, 1, 28],
  );
  assert.deepEqual([march.getFullYear(), march.getMonth(), march.getDate()], [2025, 2, 31]);
  assert.deepEqual(
    [leapFebruary.getFullYear(), leapFebruary.getMonth(), leapFebruary.getDate()],
    [2024, 1, 29],
  );
  assert.equal(toCivilDate(february), '2025-02-28');
});

test('uses the configured business day instead of the host or database timezone', () => {
  assert.equal(toCivilDate(new Date('2026-07-30T01:30:00.000Z')), '2026-07-29');
});

test('creates an automatically approved loan and its exact schedule in one transaction', async () => {
  let transactionCalls = 0;
  let createdLoan: CreateLoanDTO | undefined;
  let createdInstallments: CreateInstallmentDTO[] = [];

  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      transactionCalls += 1;
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async lockUserForLoanCreation() {
      return { id: 'user-1' };
    },
    async findByIdempotencyKey() {
      return undefined;
    },
    async countOpenByUserId() {
      return 0;
    },
    async createLoan(data: CreateLoanDTO) {
      createdLoan = data;
      return {
        id: 'loan-1',
        installments: data.installments,
        installment_value: data.installmentValue,
        total_payable: data.totalPayable,
      };
    },
    async createInstallments(installments: CreateInstallmentDTO[]) {
      createdInstallments = installments;
      return installments;
    },
  } as unknown as LoanRepository;

  const service = new LoanService(
    repository,
    createUserRepository(),
    () => new Date(2025, 0, 31, 10, 30),
  );
  const result = await service.createLoan({
    userId: 'user-1',
    idempotencyKey: '00000000-0000-4000-8000-000000000001',
    amount: 3500,
    installments: 8,
  });

  assert.equal(transactionCalls, 1);
  assert.equal(createdLoan?.totalPayable, 3675);
  assert.equal(createdLoan?.installmentValue, 459.38);
  assert.equal(result.installments.length, 8);
  assert.equal(
    createdInstallments.reduce(
      (total, installment) => total + Math.round(installment.amount * 100),
      0,
    ),
    367_500,
  );
  assert.deepEqual(
    [createdInstallments[0]?.dueDate, createdInstallments[1]?.dueDate],
    ['2025-02-28', '2025-03-31'],
  );
});

test('rolls back loan creation when installment creation fails', async () => {
  let persistedLoan = false;

  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      const snapshot = persistedLoan;

      try {
        return await operation(this as unknown as LoanRepository, transaction);
      } catch (error) {
        persistedLoan = snapshot;
        throw error;
      }
    },
    async lockUserForLoanCreation() {
      return { id: 'user-1' };
    },
    async findByIdempotencyKey() {
      return undefined;
    },
    async countOpenByUserId() {
      return 0;
    },
    async createLoan(data: CreateLoanDTO) {
      persistedLoan = true;
      return {
        id: 'loan-1',
        installments: data.installments,
        total_payable: data.totalPayable,
      };
    },
    async createInstallments() {
      throw new Error('installment insert failed');
    },
  } as unknown as LoanRepository;

  const service = new LoanService(repository, createUserRepository());

  await assert.rejects(
    service.createLoan({
      userId: 'user-1',
      idempotencyKey: '00000000-0000-4000-8000-000000000001',
      amount: 3500,
      installments: 8,
    }),
    /installment insert failed/,
  );
  assert.equal(persistedLoan, false);
});

test('turns a lost concurrent approval race into a domain conflict', async () => {
  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async approve() {
      return undefined;
    },
    async findById() {
      return { id: 'loan-1', status: 'rejected' };
    },
  } as unknown as LoanRepository;

  const service = new LoanService(repository, createUserRepository());

  await assert.rejects(
    service.approveLoan('loan-1', 'admin-1'),
    (error: unknown) =>
      error instanceof AppError && error.statusCode === 400 && error.code === 'LOAN_NOT_PENDING',
  );
});

test('uses the highest rounded installment when applying the income policy', async () => {
  const userRepository = {
    async findById() {
      return {
        id: 'user-1',
        monthly_income: '1000.00',
        credit_score: 650,
      };
    },
  } as unknown as UserRepository;
  const service = new LoanService({} as LoanRepository, userRepository);

  const result = await service.simulateLoan({
    userId: 'user-1',
    amount: 857.15,
    installments: 3,
  });

  assert.equal(result.installmentValue, 300.01);
  assert.equal(result.decision.status, 'pending_review');
});

test('replays an existing loan when the same idempotency key is retried', async () => {
  let installmentCreationCalls = 0;
  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async lockUserForLoanCreation() {
      return { id: 'user-1' };
    },
    async createLoan() {
      return undefined;
    },
    async findByIdempotencyKey() {
      return {
        id: 'loan-1',
        amount: '3500.00',
        installments: 8,
        installment_value: '459.38',
        status: 'auto_approved',
        reviewed_by: null,
        decision_reason: 'Loan matched automatic approval criteria.',
      };
    },
    async findInstallments() {
      return [{ id: 'installment-1' }];
    },
    async createInstallments() {
      installmentCreationCalls += 1;
      return [];
    },
  } as unknown as LoanRepository;
  const service = new LoanService(repository, createUserRepository());

  const result = await service.createLoan({
    userId: 'user-1',
    idempotencyKey: '00000000-0000-4000-8000-000000000001',
    amount: 3500,
    installments: 8,
  });

  assert.equal(result.replayed, true);
  assert.equal(result.loan.id, 'loan-1');
  assert.equal(result.installments.length, 1);
  assert.equal(installmentCreationCalls, 0);
});

test('rejects reusing an idempotency key with different loan terms', async () => {
  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async lockUserForLoanCreation() {
      return { id: 'user-1' };
    },
    async createLoan() {
      return undefined;
    },
    async findByIdempotencyKey() {
      return {
        id: 'loan-1',
        amount: '4000.00',
        installments: 8,
      };
    },
  } as unknown as LoanRepository;
  const service = new LoanService(repository, createUserRepository());

  await assert.rejects(
    service.createLoan({
      userId: 'user-1',
      idempotencyKey: '00000000-0000-4000-8000-000000000001',
      amount: 3500,
      installments: 8,
    }),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 409 &&
      error.code === 'IDEMPOTENCY_KEY_REUSED',
  );
});

test('forbids an administrator from approving their own loan', async () => {
  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async approve() {
      return undefined;
    },
    async findById() {
      return {
        id: 'loan-1',
        user_id: 'admin-1',
        status: 'pending_review',
      };
    },
  } as unknown as LoanRepository;
  const service = new LoanService(repository, createUserRepository());

  await assert.rejects(
    service.approveLoan('loan-1', 'admin-1'),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 403 &&
      error.code === 'LOAN_SELF_REVIEW_FORBIDDEN',
  );
});

test('reads approved loan details only after the approval transaction commits', async () => {
  const events: string[] = [];

  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      events.push('begin');
      const result = await operation(this as unknown as LoanRepository, transaction);
      events.push('commit');
      return result;
    },
    async approve() {
      events.push('approve');
      return {
        id: 'loan-1',
        user_id: 'user-1',
        installments: 2,
        total_payable: '105.00',
      };
    },
    async createInstallments() {
      events.push('installments');
      return [];
    },
    async findLoanWithUser() {
      events.push('details');
      return { id: 'loan-1', user_id: 'user-1', status: 'approved' };
    },
    async findInstallments() {
      return [];
    },
  } as unknown as LoanRepository;

  const service = new LoanService(repository, createUserRepository());
  await service.approveLoan('loan-1', 'admin-1');

  assert.deepEqual(events, ['begin', 'approve', 'installments', 'commit', 'details']);
});

test('enforces the open-loan quota after serializing creations for a user', async () => {
  let createCalls = 0;
  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async lockUserForLoanCreation() {
      return { id: 'user-1' };
    },
    async findByIdempotencyKey() {
      return undefined;
    },
    async countOpenByUserId() {
      return 20;
    },
    async createLoan() {
      createCalls += 1;
      return undefined;
    },
  } as unknown as LoanRepository;
  const service = new LoanService(repository, createUserRepository());

  await assert.rejects(
    service.createLoan({
      userId: 'user-1',
      idempotencyKey: '00000000-0000-4000-8000-000000000001',
      amount: 3500,
      installments: 8,
    }),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 409 &&
      error.code === 'OPEN_LOAN_LIMIT_REACHED',
  );
  assert.equal(createCalls, 0);
});

test('returns the persisted initial decision instead of reevaluating an idempotent replay', async () => {
  const repository = {
    async withTransaction<T>(
      operation: (repository: LoanRepository, database: postgres.TransactionSql) => Promise<T>,
    ) {
      return await operation(this as unknown as LoanRepository, transaction);
    },
    async lockUserForLoanCreation() {
      return { id: 'user-1' };
    },
    async findByIdempotencyKey() {
      return {
        id: 'loan-1',
        amount: '3500.00',
        installments: 8,
        installment_value: '459.38',
        status: 'paid',
        reviewed_by: null,
        decision_reason: 'Loan matched automatic approval criteria.',
      };
    },
    async findInstallments() {
      return [];
    },
  } as unknown as LoanRepository;
  const changedProfile = {
    async findById() {
      return {
        id: 'user-1',
        monthly_income: '500.00',
        credit_score: 1,
      };
    },
  } as unknown as UserRepository;
  const service = new LoanService(repository, changedProfile);

  const result = await service.createLoan({
    userId: 'user-1',
    idempotencyKey: '00000000-0000-4000-8000-000000000001',
    amount: 3500,
    installments: 8,
  });

  assert.equal(result.replayed, true);
  assert.equal(result.decision.status, 'auto_approved');
  assert.equal(result.decision.approved, true);
});

test('validates the rejection reason after trimming it', async () => {
  let rejectCalls = 0;
  const repository = {
    async reject() {
      rejectCalls += 1;
      return { id: 'loan-1' };
    },
  } as unknown as LoanRepository;
  const service = new LoanService(repository, createUserRepository());

  await assert.rejects(
    service.rejectLoan('loan-1', 'admin-1', ' x '),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 400 &&
      error.code === 'REJECTION_REASON_REQUIRED',
  );
  assert.equal(rejectCalls, 0);
});

test('returns a bounded loan page with a stable next cursor', async () => {
  let receivedLimit = 0;
  const repository = {
    async findByUserId(_userId: string, options: { limit: number }) {
      receivedLimit = options.limit;
      return [{ id: 'loan-3' }, { id: 'loan-2' }, { id: 'loan-1' }];
    },
  } as unknown as LoanRepository;
  const service = new LoanService(repository, createUserRepository());

  const result = await service.listUserLoans('user-1', { limit: 2 });

  assert.equal(receivedLimit, 2);
  assert.deepEqual(result.loans, [{ id: 'loan-3' }, { id: 'loan-2' }]);
  assert.equal(result.nextCursor, 'loan-2');
});
