import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import bcrypt from 'bcrypt';
import { buildApp } from '../app.js';
import { sql } from '../database/db.js';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for integration tests.');
}

const databaseName = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));

if (!databaseName.endsWith('_test')) {
  throw new Error(
    `Integration tests require a disposable database ending in "_test"; received "${databaseName}".`,
  );
}

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is required for integration tests.');
}

const app = buildApp({ logger: false });
type InjectResponse = Awaited<ReturnType<typeof app.inject>>;

after(async () => {
  await app.close();
  await sql.end({ timeout: 5 });
});

function assertStatus(response: InjectResponse, expectedStatus: number) {
  assert.equal(
    response.statusCode,
    expectedStatus,
    `Expected HTTP ${expectedStatus}, received ${response.statusCode}: ${response.body}`,
  );
}

async function login(email: string, password: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: {
      email,
      password,
    },
  });

  assertStatus(response, 200);
  const payload = response.json();
  assert.equal(typeof payload.token, 'string');
  return payload.token as string;
}

test('runs the complete customer and admin loan lifecycle against PostgreSQL', async () => {
  await sql`TRUNCATE TABLE payments, loan_installments, loans, users CASCADE`;

  const customer = {
    name: 'Cliente Integração',
    email: 'customer.integration@example.com',
    password: 'CustomerIntegration123',
    cpf: '52998224725',
    monthlyIncome: 10_000,
    creditScore: 800,
  };
  const admin = {
    name: 'Admin Integração',
    email: 'admin.integration@example.com',
    password: 'AdminIntegration123',
    cpf: '11144477735',
  };

  const createUserResponse = await app.inject({
    method: 'POST',
    url: '/users',
    payload: customer,
  });

  assertStatus(createUserResponse, 201);
  assert.equal(createUserResponse.json().user.role, 'user');

  const adminPasswordHash = await bcrypt.hash(admin.password, 4);

  await sql`
    INSERT INTO users (
      name,
      email,
      password_hash,
      cpf,
      monthly_income,
      credit_score,
      role
    ) VALUES (
      ${admin.name},
      ${admin.email},
      ${adminPasswordHash},
      ${admin.cpf},
      15000,
      900,
      'admin'
    )
  `;

  const customerToken = await login(customer.email, customer.password);
  const adminToken = await login(admin.email, admin.password);
  const customerAuthorization = {
    authorization: `Bearer ${customerToken}`,
  };
  const adminAuthorization = {
    authorization: `Bearer ${adminToken}`,
  };

  const profileResponse = await app.inject({
    method: 'GET',
    url: '/me',
    headers: customerAuthorization,
  });

  assertStatus(profileResponse, 200);
  assert.equal(profileResponse.json().user.email, customer.email);

  const simulationResponse = await app.inject({
    method: 'POST',
    url: '/loans/simulate',
    headers: customerAuthorization,
    payload: {
      amount: 3500,
      installments: 8,
    },
  });

  assertStatus(simulationResponse, 200);
  assert.equal(simulationResponse.json().decision.status, 'auto_approved');

  const automaticLoanResponse = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: customerAuthorization,
    payload: {
      amount: 3500,
      installments: 8,
    },
  });

  assertStatus(automaticLoanResponse, 201);
  const automaticLoan = automaticLoanResponse.json();
  assert.equal(automaticLoan.loan.status, 'auto_approved');
  assert.equal(automaticLoan.installments.length, 8);

  const installmentTotalInCents = automaticLoan.installments.reduce(
    (total: number, installment: { amount: string }) => {
      return total + Math.round(Number(installment.amount) * 100);
    },
    0,
  );
  assert.equal(
    installmentTotalInCents,
    Math.round(Number(automaticLoan.loan.total_payable) * 100),
  );

  const installmentId = automaticLoan.installments[0].id as string;
  const firstPaymentResponse = await app.inject({
    method: 'POST',
    url: `/installments/${installmentId}/pay`,
    headers: customerAuthorization,
  });
  const repeatedPaymentResponse = await app.inject({
    method: 'POST',
    url: `/installments/${installmentId}/pay`,
    headers: customerAuthorization,
  });

  assertStatus(firstPaymentResponse, 200);
  assertStatus(repeatedPaymentResponse, 200);
  assert.equal(firstPaymentResponse.json().payment.id, repeatedPaymentResponse.json().payment.id);

  const pendingLoanResponse = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: customerAuthorization,
    payload: {
      amount: 10_000,
      installments: 10,
    },
  });

  assertStatus(pendingLoanResponse, 201);
  const pendingLoan = pendingLoanResponse.json();
  assert.equal(pendingLoan.loan.status, 'pending_review');
  assert.equal(pendingLoan.installments.length, 0);

  const forbiddenAdminResponse = await app.inject({
    method: 'GET',
    url: '/admin/loans',
    headers: customerAuthorization,
  });

  assertStatus(forbiddenAdminResponse, 403);

  const adminListResponse = await app.inject({
    method: 'GET',
    url: '/admin/loans?status=pending_review',
    headers: adminAuthorization,
  });

  assertStatus(adminListResponse, 200);
  assert.equal(
    adminListResponse.json().loans.some(
      (loan: { id: string }) => loan.id === pendingLoan.loan.id,
    ),
    true,
  );

  const approvalResponse = await app.inject({
    method: 'PATCH',
    url: `/admin/loans/${pendingLoan.loan.id}/approve`,
    headers: adminAuthorization,
  });

  assertStatus(approvalResponse, 200);
  assert.equal(approvalResponse.json().loan.status, 'approved');
  assert.equal(approvalResponse.json().installments.length, 10);

  const rejectableLoanResponse = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: customerAuthorization,
    payload: {
      amount: 12_000,
      installments: 12,
    },
  });

  assertStatus(rejectableLoanResponse, 201);

  const rejectionResponse = await app.inject({
    method: 'PATCH',
    url: `/admin/loans/${rejectableLoanResponse.json().loan.id}/reject`,
    headers: adminAuthorization,
    payload: {
      reason: 'Renda insuficiente para o valor solicitado.',
    },
  });

  assertStatus(rejectionResponse, 200);
  assert.equal(rejectionResponse.json().loan.status, 'rejected');

  const openApiResponse = await app.inject({
    method: 'GET',
    url: '/docs/json',
  });

  assertStatus(openApiResponse, 200);
  assert.equal(openApiResponse.json().openapi, '3.0.3');
});
