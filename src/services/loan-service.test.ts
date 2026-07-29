import test from 'node:test';
import assert from 'node:assert/strict';
import type postgres from 'postgres';
import {
  addMonthsClamped,
  LoanService,
  splitAmountIntoInstallments,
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

  assert.deepEqual(amounts, [
    459.38,
    459.38,
    459.38,
    459.38,
    459.38,
    459.38,
    459.38,
    459.34,
  ]);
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
  assert.deepEqual(
    [march.getFullYear(), march.getMonth(), march.getDate()],
    [2025, 2, 31],
  );
  assert.deepEqual(
    [leapFebruary.getFullYear(), leapFebruary.getMonth(), leapFebruary.getDate()],
    [2024, 1, 29],
  );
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
    [
      createdInstallments[0]?.dueDate.getMonth(),
      createdInstallments[0]?.dueDate.getDate(),
      createdInstallments[1]?.dueDate.getMonth(),
      createdInstallments[1]?.dueDate.getDate(),
    ],
    [1, 28, 2, 31],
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
    service.createLoan({ userId: 'user-1', amount: 3500, installments: 8 }),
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
      error instanceof AppError &&
      error.statusCode === 400 &&
      error.code === 'LOAN_NOT_PENDING',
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
