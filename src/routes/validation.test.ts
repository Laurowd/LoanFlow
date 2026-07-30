import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { buildApp } from '../app.js';

const app = buildApp({ logger: false });

after(async () => {
  await app.close();
});

function assertApiError(response: Awaited<ReturnType<typeof app.inject>>, expectedCode: string) {
  assert.equal(response.statusCode, 400);
  const payload = response.json();
  assert.deepEqual(Object.keys(payload).sort(), ['code', 'message']);
  assert.equal(payload.code, expectedCode);
  assert.equal(typeof payload.message, 'string');
}

test('returns a consistent error when the JSON body is absent', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/login',
  });

  assertApiError(response, 'INVALID_LOGIN_PAYLOAD');
});

test('returns a consistent error for malformed JSON', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/login',
    headers: {
      'content-type': 'application/json',
    },
    payload: '{"email":',
  });

  assertApiError(response, 'INVALID_JSON_PAYLOAD');
});

test('validates login email and password limits', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: {
      email: 'not-an-email',
      password: '123',
    },
  });

  assertApiError(response, 'INVALID_LOGIN_PAYLOAD');
});

test('rejects invalid user fields and unexpected role escalation', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/users',
    payload: {
      name: 'Client Name',
      email: 'client@example.com',
      password: 'secure-password',
      cpf: '12345678901',
      monthlyIncome: 4_200,
      creditScore: 690,
      role: 'admin',
    },
  });

  assertApiError(response, 'INVALID_USER_PAYLOAD');
});

test('validates score, income and CPF formats', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/users',
    payload: {
      name: 'Client Name',
      email: 'client@example.com',
      password: 'secure-password',
      cpf: 'invalid-cpf',
      monthlyIncome: 0,
      creditScore: 1_001,
    },
  });

  assertApiError(response, 'INVALID_USER_PAYLOAD');
});

test('caps installments before authentication or service allocation', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: {
      'idempotency-key': '00000000-0000-4000-8000-000000000001',
    },
    payload: {
      amount: 3_500,
      installments: 1_000_000_000,
    },
  });

  assertApiError(response, 'INVALID_LOAN_PAYLOAD');
});

test('enforces loan amount and installment bounds', async () => {
  const responses = await Promise.all([
    app.inject({
      method: 'POST',
      url: '/loans/simulate',
      payload: { amount: 99.99, installments: 12 },
    }),
    app.inject({
      method: 'POST',
      url: '/loans/simulate',
      payload: { amount: 1_000_000.01, installments: 12 },
    }),
    app.inject({
      method: 'POST',
      url: '/loans/simulate',
      payload: { amount: 1_000, installments: 36.5 },
    }),
    app.inject({
      method: 'POST',
      url: '/loans/simulate',
      payload: { amount: 1_000.001, installments: 12 },
    }),
  ]);

  for (const response of responses) {
    assertApiError(response, 'INVALID_LOAN_PAYLOAD');
  }
});

test('requires a valid idempotency key before creating a loan', async () => {
  const responses = await Promise.all([
    app.inject({
      method: 'POST',
      url: '/loans',
      payload: { amount: 3_500, installments: 8 },
    }),
    app.inject({
      method: 'POST',
      url: '/loans',
      headers: {
        'idempotency-key': 'reused-browser-request',
      },
      payload: { amount: 3_500, installments: 8 },
    }),
  ]);

  for (const response of responses) {
    assertApiError(response, 'INVALID_IDEMPOTENCY_KEY');
  }
});

test('rejects invalid loan and installment UUIDs before authentication', async () => {
  const [loanResponse, installmentResponse] = await Promise.all([
    app.inject({
      method: 'GET',
      url: '/loans/not-a-uuid',
    }),
    app.inject({
      method: 'POST',
      url: '/installments/not-a-uuid/pay',
    }),
  ]);

  assertApiError(loanResponse, 'LOAN_ID_REQUIRED');
  assertApiError(installmentResponse, 'INSTALLMENT_ID_REQUIRED');
});

test('rejects invalid admin status filters before database access', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/admin/loans?status=unknown',
  });

  assertApiError(response, 'INVALID_LOAN_STATUS');
});

test('validates pagination cursors and limits before database access', async () => {
  const [customerLimit, customerCursor, adminLimit] = await Promise.all([
    app.inject({
      method: 'GET',
      url: '/loans/my?limit=0',
    }),
    app.inject({
      method: 'GET',
      url: '/loans/my?cursor=not-a-uuid',
    }),
    app.inject({
      method: 'GET',
      url: '/admin/loans?limit=101',
    }),
  ]);

  for (const response of [customerLimit, customerCursor, adminLimit]) {
    assertApiError(response, 'INVALID_PAGINATION');
  }
});

test('validates and limits rejection reasons', async () => {
  const response = await app.inject({
    method: 'PATCH',
    url: '/admin/loans/00000000-0000-4000-8000-000000000000/reject',
    payload: {
      reason: ' '.repeat(1_001),
    },
  });

  assertApiError(response, 'REJECTION_REASON_REQUIRED');
});
