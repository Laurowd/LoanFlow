import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp, parseTrustedProxies } from './app.js';

test('trusts forwarded addresses only from explicitly configured proxies', () => {
  assert.equal(parseTrustedProxies(undefined), false);
  assert.deepEqual(parseTrustedProxies('loopback, 10.0.0.0/8, 2001:db8::1'), [
    'loopback',
    '10.0.0.0/8',
    '2001:db8::1',
  ]);

  for (const unsafeValue of [
    'true',
    '*',
    'proxy.example.com',
    '0.0.0.0/0',
    '::/0',
    '10.0.0.0/99',
  ]) {
    assert.throws(() => parseTrustedProxies(unsafeValue), /TRUST_PROXY/);
  }
});

test('allows configured local origins and omits CORS headers for untrusted origins', async (context) => {
  const app = buildApp({ logger: false });
  context.after(() => app.close());

  const [allowedResponse, untrustedResponse, preflightResponse] = await Promise.all([
    app.inject({
      method: 'GET',
      url: '/',
      headers: { origin: 'http://localhost:5173' },
    }),
    app.inject({
      method: 'GET',
      url: '/',
      headers: { origin: 'https://untrusted.example' },
    }),
    app.inject({
      method: 'OPTIONS',
      url: '/loans',
      headers: {
        origin: 'http://localhost:5173',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'Authorization, Idempotency-Key',
      },
    }),
  ]);

  assert.equal(allowedResponse.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(untrustedResponse.headers['access-control-allow-origin'], undefined);
  assert.equal(preflightResponse.statusCode, 204);
  assert.match(
    String(preflightResponse.headers['access-control-allow-headers']),
    /Idempotency-Key/i,
  );
  assert.equal(allowedResponse.headers['x-content-type-options'], 'nosniff');
});

test('rate limits repeated login attempts before expensive authentication work', async (context) => {
  const app = buildApp({ logger: false });
  context.after(() => app.close());

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {
        email: 'invalid',
        password: 'short',
      },
    });
    assert.equal(response.statusCode, 400);
  }

  const limitedResponse = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: {
      email: 'invalid',
      password: 'short',
    },
  });

  assert.equal(limitedResponse.statusCode, 429);
  assert.equal(limitedResponse.json().code, 'RATE_LIMIT_EXCEEDED');
});

test('rate limits public registrations', async (context) => {
  const app = buildApp({ logger: false });
  context.after(() => app.close());

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await app.inject({
      method: 'POST',
      url: '/users',
      payload: {},
    });
    assert.equal(response.statusCode, 400);
  }

  const limitedResponse = await app.inject({
    method: 'POST',
    url: '/users',
    payload: {},
  });

  assert.equal(limitedResponse.statusCode, 429);
  assert.equal(limitedResponse.json().code, 'RATE_LIMIT_EXCEEDED');
});

test('rate limits loan simulations and creations', async (context) => {
  const app = buildApp({ logger: false });
  context.after(() => app.close());

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const response = await app.inject({
      method: 'POST',
      url: '/loans/simulate',
      payload: { amount: 3_500, installments: 8 },
    });
    assert.equal(response.statusCode, 401);
  }

  const limitedSimulation = await app.inject({
    method: 'POST',
    url: '/loans/simulate',
    payload: { amount: 3_500, installments: 8 },
  });
  assert.equal(limitedSimulation.statusCode, 429);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await app.inject({
      method: 'POST',
      url: '/loans',
      headers: {
        'idempotency-key': `00000000-0000-4000-8000-${String(attempt).padStart(12, '0')}`,
      },
      payload: { amount: 3_500, installments: 8 },
    });
    assert.equal(response.statusCode, 401);
  }

  const limitedCreation = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: {
      'idempotency-key': '00000000-0000-4000-8000-000000000999',
    },
    payload: { amount: 3_500, installments: 8 },
  });
  assert.equal(limitedCreation.statusCode, 429);
});

test('applies a global rate limit to routes without a stricter local limit', async (context) => {
  const app = buildApp({ logger: false });
  context.after(() => app.close());

  for (let attempt = 0; attempt < 120; attempt += 1) {
    const response = await app.inject({
      method: 'GET',
      url: '/',
    });
    assert.equal(response.statusCode, 200);
  }

  const limitedResponse = await app.inject({
    method: 'GET',
    url: '/',
  });

  assert.equal(limitedResponse.statusCode, 429);
  assert.equal(limitedResponse.json().code, 'RATE_LIMIT_EXCEEDED');
});
