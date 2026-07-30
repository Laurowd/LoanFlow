import assert from 'node:assert/strict';
import test from 'node:test';
import type { CreateUserData } from '../repositories/user-repository.js';
import { AppError } from '../shared/errors.js';
import { UserService } from './user-service.js';

const request = {
  name: 'Cliente Teste',
  email: 'cliente@loanflow.dev',
  password: 'LoanFlow123',
  cpf: '12345678901',
  monthlyIncome: 4200,
  creditScore: 690,
};

function repository(
  overrides: Partial<{
    create(data: CreateUserData): Promise<unknown>;
    findByEmail(email: string): Promise<unknown>;
    findByCpf(cpf: string): Promise<unknown>;
    findById(id: string): Promise<unknown>;
  }> = {},
) {
  return {
    async create(data: CreateUserData) {
      return data;
    },
    async findByEmail() {
      return undefined;
    },
    async findByCpf() {
      return undefined;
    },
    async findById() {
      return undefined;
    },
    ...overrides,
  };
}

function expectConflict(code: string) {
  return (error: unknown) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 409);
    assert.equal(error.code, code);
    return true;
  };
}

test('uses the same public conflict for an email that is already registered', async () => {
  const service = new UserService(
    repository({
      async findByEmail() {
        return { id: 'existing-user' };
      },
    }),
  );

  await assert.rejects(service.createUser(request), expectConflict('USER_ALREADY_REGISTERED'));
});

test('uses the same public conflict for a CPF that is already registered', async () => {
  const service = new UserService(
    repository({
      async findByCpf() {
        return { id: 'existing-user' };
      },
    }),
  );

  await assert.rejects(service.createUser(request), expectConflict('USER_ALREADY_REGISTERED'));
});

test('maps a concurrent CPF unique violation to a conflict', async () => {
  const service = new UserService(
    repository({
      async create() {
        throw Object.assign(new Error('duplicate key'), {
          code: '23505',
          constraint_name: 'users_cpf_key',
        });
      },
    }),
  );

  await assert.rejects(service.createUser(request), expectConflict('USER_ALREADY_REGISTERED'));
});

test('normalizes email and CPF before persistence', async () => {
  let persisted: CreateUserData | undefined;
  const service = new UserService(
    repository({
      async create(data) {
        persisted = data;
        return data;
      },
    }),
  );

  await service.createUser({
    ...request,
    email: '  Cliente@LoanFlow.dev ',
    cpf: '123.456.789-01',
  });

  assert.equal(persisted?.email, 'cliente@loanflow.dev');
  assert.equal(persisted?.cpf, '12345678901');
});

test('always persists public registrations as users even when role admin is injected', async () => {
  let persisted: CreateUserData | undefined;
  const service = new UserService(
    repository({
      async create(data) {
        persisted = data;
        return data;
      },
    }),
  );
  const maliciousRequest = { ...request, role: 'admin' as const };

  await service.createUser(maliciousRequest);

  assert.equal(persisted?.role, 'user');
});

test('rejects values that become invalid after normalization', async () => {
  const service = new UserService(repository());

  await assert.rejects(
    service.createUser({ ...request, name: ' a ' }),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 400 &&
      error.code === 'INVALID_USER_PAYLOAD',
  );
});

test('rejects passwords beyond the bcrypt UTF-8 byte limit', async () => {
  let repositoryCalls = 0;
  const service = new UserService(
    repository({
      async findByEmail() {
        repositoryCalls += 1;
        return undefined;
      },
    }),
  );

  await assert.rejects(
    service.createUser({ ...request, password: `${'😀'.repeat(18)}A` }),
    (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 400 &&
      error.code === 'INVALID_USER_PAYLOAD',
  );
  assert.equal(repositoryCalls, 0);
});
