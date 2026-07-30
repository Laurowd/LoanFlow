import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fastify from 'fastify';
import jwt from 'jsonwebtoken';
import { createAuthMiddleware, type CurrentUserRepository } from './auth-middleware.js';
import { accessTokenConfig, signAccessToken } from '../shared/access-token.js';

const secret = 'auth-middleware-test-secret-with-at-least-32-bytes';
const userId = 'd9ef4dd2-77f0-4b52-b538-d623cf6a0881';

function buildProtectedApp(
  userRepository: CurrentUserRepository,
  getJwtSecret: () => string | undefined = () => secret,
) {
  const app = Fastify({ logger: false });

  app.get(
    '/protected',
    {
      preHandler: createAuthMiddleware({ userRepository, getJwtSecret }),
    },
    async (request) => ({ user: request.user }),
  );

  return app;
}

function authorization(token: string) {
  return { authorization: `Bearer ${token}` };
}

function userRepository(role: 'user' | 'admin' = 'user'): CurrentUserRepository {
  return {
    async findById(id) {
      return { id, role };
    },
  };
}

test('loads the current database role instead of trusting a token claim', async (context) => {
  let lookedUpUserId = '';
  const repository: CurrentUserRepository = {
    async findById(id) {
      lookedUpUserId = id;
      return { id, role: 'user' };
    },
  };
  const token = jwt.sign(
    {
      role: 'admin',
      tokenUse: accessTokenConfig.tokenUse,
    },
    secret,
    {
      algorithm: accessTokenConfig.algorithm,
      audience: accessTokenConfig.audience,
      expiresIn: '1h',
      issuer: accessTokenConfig.issuer,
      subject: userId,
    },
  );
  const app = buildProtectedApp(repository);
  context.after(() => app.close());

  const response = await app.inject({
    method: 'GET',
    url: '/protected',
    headers: authorization(token),
  });

  assert.equal(response.statusCode, 200);
  assert.equal(lookedUpUserId, userId);
  assert.deepEqual(response.json().user, {
    userId,
    role: 'user',
  });
});

test('rejects a valid token when its subject no longer exists', async (context) => {
  const app = buildProtectedApp({
    async findById() {
      return undefined;
    },
  });
  context.after(() => app.close());

  const response = await app.inject({
    method: 'GET',
    url: '/protected',
    headers: authorization(signAccessToken(userId, secret)),
  });

  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.json(), {
    message: 'Invalid or expired token',
    code: 'TOKEN_INVALID',
  });
});

test('validates access-token algorithm, issuer, audience and required claims', async (context) => {
  const invalidTokens = [
    jwt.sign({ tokenUse: accessTokenConfig.tokenUse }, secret, {
      algorithm: 'HS384',
      audience: accessTokenConfig.audience,
      expiresIn: '1h',
      issuer: accessTokenConfig.issuer,
      subject: userId,
    }),
    jwt.sign({ tokenUse: accessTokenConfig.tokenUse }, secret, {
      algorithm: accessTokenConfig.algorithm,
      audience: accessTokenConfig.audience,
      expiresIn: '1h',
      issuer: 'another-issuer',
      subject: userId,
    }),
    jwt.sign({ tokenUse: accessTokenConfig.tokenUse }, secret, {
      algorithm: accessTokenConfig.algorithm,
      audience: 'another-audience',
      expiresIn: '1h',
      issuer: accessTokenConfig.issuer,
      subject: userId,
    }),
    jwt.sign({}, secret, {
      algorithm: accessTokenConfig.algorithm,
      audience: accessTokenConfig.audience,
      expiresIn: '1h',
      issuer: accessTokenConfig.issuer,
      subject: userId,
    }),
    jwt.sign({ tokenUse: accessTokenConfig.tokenUse }, secret, {
      algorithm: accessTokenConfig.algorithm,
      audience: accessTokenConfig.audience,
      expiresIn: '1h',
      issuer: accessTokenConfig.issuer,
    }),
    jwt.sign({ tokenUse: accessTokenConfig.tokenUse }, secret, {
      algorithm: accessTokenConfig.algorithm,
      audience: accessTokenConfig.audience,
      issuer: accessTokenConfig.issuer,
      subject: userId,
    }),
  ];
  let databaseCalls = 0;
  const app = buildProtectedApp({
    async findById() {
      databaseCalls += 1;
      return { id: userId, role: 'user' };
    },
  });
  context.after(() => app.close());

  for (const token of invalidTokens) {
    const response = await app.inject({
      method: 'GET',
      url: '/protected',
      headers: authorization(token),
    });

    assert.equal(response.statusCode, 401);
    assert.equal(response.json().code, 'TOKEN_INVALID');
  }

  assert.equal(databaseCalls, 0);
});

test('does not hide database failures as invalid tokens', async (context) => {
  const app = buildProtectedApp({
    async findById() {
      throw new Error('database unavailable');
    },
  });
  context.after(() => app.close());

  const response = await app.inject({
    method: 'GET',
    url: '/protected',
    headers: authorization(signAccessToken(userId, secret)),
  });

  assert.equal(response.statusCode, 500);
});

test('returns stable errors for missing bearer credentials and server secret', async (context) => {
  const app = buildProtectedApp(userRepository(), () => undefined);
  context.after(() => app.close());

  const missingTokenResponse = await app.inject({
    method: 'GET',
    url: '/protected',
  });
  const malformedTokenResponse = await app.inject({
    method: 'GET',
    url: '/protected',
    headers: { authorization: 'Bearer token with spaces' },
  });
  const missingSecretResponse = await app.inject({
    method: 'GET',
    url: '/protected',
    headers: authorization(signAccessToken(userId, secret)),
  });

  assert.equal(missingTokenResponse.statusCode, 401);
  assert.equal(missingTokenResponse.json().code, 'TOKEN_NOT_PROVIDED');
  assert.equal(malformedTokenResponse.statusCode, 401);
  assert.equal(malformedTokenResponse.json().code, 'TOKEN_NOT_PROVIDED');
  assert.equal(missingSecretResponse.statusCode, 500);
  assert.equal(missingSecretResponse.json().code, 'JWT_SECRET_MISSING');
});

test('rejects weak server secrets before token verification', async (context) => {
  const app = buildProtectedApp(userRepository(), () => 'short-secret');
  context.after(() => app.close());

  const response = await app.inject({
    method: 'GET',
    url: '/protected',
    headers: authorization(signAccessToken(userId, secret)),
  });

  assert.equal(response.statusCode, 500);
  assert.equal(response.json().code, 'JWT_SECRET_INVALID');
});
