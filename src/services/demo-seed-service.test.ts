import assert from 'node:assert/strict';
import test from 'node:test';
import type { DemoSeedConfig } from '../config/demo-config.js';
import type {
  DemoInstallmentData,
  DemoLoanData,
  DemoUserData,
} from '../repositories/demo-seed-repository.js';
import { DemoSeedService, type DemoSeedRepositoryContract } from './demo-seed-service.js';

const config: DemoSeedConfig = {
  userEmail: 'cliente@loanflow.demo',
  userPassword: 'ClienteDemo123',
  adminEmail: 'admin@loanflow.demo',
  adminPassword: 'AdminDemo123',
};

function memoryRepository() {
  const users = new Map<string, DemoUserData & { id: string }>();
  const loans = new Map<string, DemoLoanData>();
  const installments = new Map<string, DemoInstallmentData>();

  const repository: DemoSeedRepositoryContract = {
    async upsertUser(data) {
      const current = users.get(data.cpf);

      if (current && (current.email !== data.email || current.name !== data.name)) {
        throw new Error('Refusing to overwrite an account with a different demo identity.');
      }

      const record = { ...data, id: current?.id ?? `user-${users.size + 1}` };
      users.set(data.cpf, record);
      return { id: record.id };
    },
    async upsertLoan(data) {
      if (!loans.has(data.id)) {
        loans.set(data.id, data);
      }
      return { id: data.id };
    },
    async upsertInstallment(data) {
      const key = `${data.loanId}:${data.installmentNumber}`;
      if (!installments.has(key)) {
        installments.set(key, data);
      }
    },
  };

  return { repository, users, loans, installments };
}

test('creates the demo client, admin and a compact useful portfolio dataset', async () => {
  const memory = memoryRepository();
  const service = new DemoSeedService(memory.repository, async (password) => `bcrypt:${password}`);

  const result = await service.seed(config);

  assert.equal(memory.users.size, 2);
  const seededUsers = [...memory.users.values()];
  assert.equal(seededUsers.find((user) => user.email === config.userEmail)?.role, 'user');
  assert.equal(seededUsers.find((user) => user.email === config.adminEmail)?.role, 'admin');
  assert.equal(
    seededUsers.find((user) => user.email === config.userEmail)?.passwordHash,
    `bcrypt:${config.userPassword}`,
  );
  assert.equal(memory.loans.size, 2);
  assert.equal(
    [...memory.loans.values()].some((loan) => loan.status === 'pending_review'),
    true,
  );
  assert.equal(
    [...memory.loans.values()].some((loan) => loan.status === 'active'),
    true,
  );
  assert.equal(memory.installments.size, 6);
  assert.deepEqual(result, {
    user: { id: 'user-1', email: config.userEmail },
    admin: { id: 'user-2', email: config.adminEmail },
    loans: 2,
    installments: 6,
  });
});

test('can run repeatedly without duplicating demo records', async () => {
  const memory = memoryRepository();
  const service = new DemoSeedService(memory.repository, async (password) => `bcrypt:${password}`);

  await service.seed(config);
  await service.seed(config);

  assert.equal(memory.users.size, 2);
  assert.equal(memory.loans.size, 2);
  assert.equal(memory.installments.size, 6);
});

test('refuses to repurpose a stable demo CPF for a different identity', async () => {
  const memory = memoryRepository();
  const service = new DemoSeedService(memory.repository, async (password) => `bcrypt:${password}`);

  await service.seed(config);
  await assert.rejects(
    () => service.seed({ ...config, userEmail: 'novo-cliente@loanflow.demo' }),
    /Refusing to overwrite/,
  );

  assert.equal(memory.users.size, 2);
  assert.equal(
    [...memory.users.values()].some((user) => user.email === 'novo-cliente@loanflow.demo'),
    false,
  );
  assert.equal(
    [...memory.users.values()].some((user) => user.email === config.userEmail),
    true,
  );
});

test('preserves interactions already made with demo loans and installments', async () => {
  const memory = memoryRepository();
  const service = new DemoSeedService(memory.repository, async (password) => `bcrypt:${password}`);

  await service.seed(config);
  const activeLoan = [...memory.loans.values()].find((loan) => loan.status === 'active');
  assert.ok(activeLoan);
  memory.loans.set(activeLoan.id, { ...activeLoan, amount: 3999 });
  const firstInstallmentKey = `${activeLoan.id}:1`;
  const firstInstallment = memory.installments.get(firstInstallmentKey);
  assert.ok(firstInstallment);
  memory.installments.set(firstInstallmentKey, { ...firstInstallment, status: 'paid' });

  await service.seed(config);

  assert.equal(memory.loans.get(activeLoan.id)?.amount, 3999);
  assert.equal(memory.installments.get(firstInstallmentKey)?.status, 'paid');
});
