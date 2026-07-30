import assert from 'node:assert/strict';
import test from 'node:test';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { AuthenticationUserRecord } from '../repositories/user-repository.js';
import { accessTokenConfig, verifyAccessToken } from '../shared/access-token.js';
import { AppError } from '../shared/errors.js';
import { AuthService } from './auth-service.js';

const secret = 'auth-service-test-secret-with-at-least-32-bytes';
const user: AuthenticationUserRecord = {
  id: 'd9ef4dd2-77f0-4b52-b538-d623cf6a0881',
  name: 'Cliente Teste',
  email: 'cliente@loanflow.dev',
  password_hash: 'stored-password-hash',
  cpf: '52998224725',
  monthly_income: '4200.00',
  credit_score: 690,
  role: 'user',
  created_at: new Date('2026-07-29T12:00:00.000Z'),
};

function repository(currentUser: AuthenticationUserRecord | undefined) {
  return {
    async findByEmail() {
      return currentUser;
    },
  };
}

test('issues a minimal, verifiable access token with stable claims', async () => {
  let normalizedEmail = '';
  let comparedPassword = '';
  let comparedHash = '';
  const service = new AuthService(
    {
      async findByEmail(email) {
        normalizedEmail = email;
        return user;
      },
    },
    {
      async comparePassword(password, passwordHash) {
        comparedPassword = password;
        comparedHash = passwordHash;
        return true;
      },
      getJwtSecret: () => secret,
    },
  );

  const result = await service.login({
    email: '  Cliente@LoanFlow.dev ',
    password: 'LoanFlow123',
  });
  const claims = verifyAccessToken(result.token, secret);
  const decoded = jwt.decode(result.token) as JwtPayload;

  assert.equal(normalizedEmail, user.email);
  assert.equal(comparedPassword, 'LoanFlow123');
  assert.equal(comparedHash, user.password_hash);
  assert.equal(claims.subject, user.id);
  assert.equal(decoded.sub, user.id);
  assert.equal(decoded.iss, accessTokenConfig.issuer);
  assert.equal(decoded.aud, accessTokenConfig.audience);
  assert.equal(decoded.tokenUse, accessTokenConfig.tokenUse);
  assert.equal(decoded.exp! - decoded.iat!, 60 * 60);
  assert.equal(decoded.role, undefined);
  assert.equal(decoded.userId, undefined);
  assert.deepEqual(result.user, {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  });
});

test('keeps invalid credentials indistinguishable when the password does not match', async () => {
  const service = new AuthService(repository(user), {
    comparePassword: async () => false,
    getJwtSecret: () => secret,
  });

  await assert.rejects(
    service.login({ email: user.email, password: 'wrong-password' }),
    (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 401);
      assert.equal(error.code, 'INVALID_CREDENTIALS');
      return true;
    },
  );
});

test('performs a password comparison even when the account does not exist', async () => {
  let comparedHash = '';
  const service = new AuthService(repository(undefined), {
    comparePassword: async (_password, passwordHash) => {
      comparedHash = passwordHash;
      return false;
    },
    getJwtSecret: () => secret,
  });

  await assert.rejects(
    service.login({ email: 'unknown@loanflow.dev', password: 'wrong-password' }),
    (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === 'INVALID_CREDENTIALS',
  );
  assert.match(comparedHash, /^\$2b\$10\$/);
});

test('fails explicitly when the signing secret is unavailable', async () => {
  const service = new AuthService(repository(user), {
    comparePassword: async () => true,
    getJwtSecret: () => undefined,
  });

  await assert.rejects(
    service.login({ email: user.email, password: 'LoanFlow123' }),
    (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 500);
      assert.equal(error.code, 'JWT_SECRET_MISSING');
      return true;
    },
  );
});

test('rejects a weak signing secret before issuing a token', async () => {
  const service = new AuthService(repository(user), {
    comparePassword: async () => true,
    getJwtSecret: () => 'short-secret',
  });

  await assert.rejects(
    service.login({ email: user.email, password: 'LoanFlow123' }),
    (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 500);
      assert.equal(error.code, 'JWT_SECRET_INVALID');
      return true;
    },
  );
});

test('rejects passwords whose UTF-8 representation exceeds bcrypt capacity', async () => {
  let repositoryCalls = 0;
  const service = new AuthService(
    {
      async findByEmail() {
        repositoryCalls += 1;
        return user;
      },
    },
    {
      comparePassword: async () => true,
      getJwtSecret: () => secret,
    },
  );

  await assert.rejects(
    service.login({ email: user.email, password: `${'😀'.repeat(18)}A` }),
    (error: unknown) =>
      error instanceof AppError && error.statusCode === 401 && error.code === 'INVALID_CREDENTIALS',
  );
  assert.equal(repositoryCalls, 0);
});
