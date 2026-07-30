import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import bcrypt from 'bcrypt';
import { buildApp } from '../app.js';
import { assertIntegrationDatabaseResetAllowed } from '../config/integration-database-reset.js';
import { sql } from '../database/db.js';
import { toBusinessCivilDate } from '../shared/civil-date.js';

const databaseUrl = process.env.DATABASE_URL;

assertIntegrationDatabaseResetAllowed(databaseUrl, process.env.ALLOW_INTEGRATION_DATABASE_RESET);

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

  const [duplicateEmailResponse, duplicateCpfResponse] = await Promise.all([
    app.inject({
      method: 'POST',
      url: '/users',
      payload: {
        ...customer,
        cpf: '39053344705',
      },
    }),
    app.inject({
      method: 'POST',
      url: '/users',
      payload: {
        ...customer,
        email: 'another.customer.integration@example.com',
      },
    }),
  ]);

  for (const conflictResponse of [duplicateEmailResponse, duplicateCpfResponse]) {
    assertStatus(conflictResponse, 409);
    assert.equal(conflictResponse.json().code, 'USER_ALREADY_REGISTERED');
  }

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
  const automaticLoanIdempotencyKey = '00000000-0000-4000-8000-000000000001';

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

  const concurrentAutomaticLoanResponses = await Promise.all(
    Array.from({ length: 2 }, () =>
      app.inject({
        method: 'POST',
        url: '/loans',
        headers: {
          ...customerAuthorization,
          'idempotency-key': automaticLoanIdempotencyKey,
        },
        payload: {
          amount: 3500,
          installments: 8,
        },
      }),
    ),
  );
  assert.deepEqual(
    concurrentAutomaticLoanResponses.map((response) => response.statusCode).sort(),
    [200, 201],
  );
  const automaticLoanResponse = concurrentAutomaticLoanResponses.find(
    (response) => response.statusCode === 201,
  );
  const concurrentReplayResponse = concurrentAutomaticLoanResponses.find(
    (response) => response.statusCode === 200,
  );
  assert.ok(automaticLoanResponse);
  assert.ok(concurrentReplayResponse);
  const automaticLoan = automaticLoanResponse.json();
  assert.equal(automaticLoan.loan.status, 'auto_approved');
  assert.equal(automaticLoan.installments.length, 8);
  assert.equal(automaticLoan.replayed, false);
  assert.equal(concurrentReplayResponse.json().loan.id, automaticLoan.loan.id);
  assert.equal(concurrentReplayResponse.json().replayed, true);
  const [automaticLoanCountRow] = await sql`
    SELECT COUNT(*)::INTEGER AS count
    FROM loans
    WHERE user_id = ${automaticLoan.loan.user_id}
      AND idempotency_key = ${automaticLoanIdempotencyKey}
  `;
  assert.ok(automaticLoanCountRow);
  assert.equal(automaticLoanCountRow.count, 1);

  const reusedKeyResponse = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: {
      ...customerAuthorization,
      'idempotency-key': automaticLoanIdempotencyKey,
    },
    payload: {
      amount: 3600,
      installments: 8,
    },
  });

  assertStatus(reusedKeyResponse, 409);
  assert.equal(reusedKeyResponse.json().code, 'IDEMPOTENCY_KEY_REUSED');

  const installmentTotalInCents = automaticLoan.installments.reduce(
    (total: number, installment: { amount: string }) => {
      return total + Math.round(Number(installment.amount) * 100);
    },
    0,
  );
  assert.equal(installmentTotalInCents, Math.round(Number(automaticLoan.loan.total_payable) * 100));

  const installmentId = automaticLoan.installments[0].id as string;
  const [
    adminSimulationResponse,
    adminCreationResponse,
    adminPersonalListResponse,
    adminPaymentResponse,
    adminSharedDetailsResponse,
  ] = await Promise.all([
    app.inject({
      method: 'POST',
      url: '/loans/simulate',
      headers: adminAuthorization,
      payload: {
        amount: 3500,
        installments: 8,
      },
    }),
    app.inject({
      method: 'POST',
      url: '/loans',
      headers: {
        ...adminAuthorization,
        'idempotency-key': '00000000-0000-4000-8000-000000000010',
      },
      payload: {
        amount: 3500,
        installments: 8,
      },
    }),
    app.inject({
      method: 'GET',
      url: '/loans/my',
      headers: adminAuthorization,
    }),
    app.inject({
      method: 'POST',
      url: `/installments/${installmentId}/pay`,
      headers: adminAuthorization,
    }),
    app.inject({
      method: 'GET',
      url: `/loans/${automaticLoan.loan.id}`,
      headers: adminAuthorization,
    }),
  ]);

  for (const forbiddenResponse of [
    adminSimulationResponse,
    adminCreationResponse,
    adminPersonalListResponse,
    adminPaymentResponse,
  ]) {
    assertStatus(forbiddenResponse, 403);
    assert.equal(forbiddenResponse.json().code, 'FORBIDDEN');
  }

  assertStatus(adminSharedDetailsResponse, 200);
  assert.equal(adminSharedDetailsResponse.json().loan.id, automaticLoan.loan.id);

  const businessToday = toBusinessCivilDate(new Date());
  const [year, month, day] = businessToday.split('-').map(Number);
  const previousBusinessDate = new Date(Date.UTC(year!, month! - 1, day! - 1))
    .toISOString()
    .slice(0, 10);

  await sql`
    UPDATE loan_installments
    SET due_date = ${previousBusinessDate}::DATE
    WHERE id = ${installmentId}
  `;
  const overdueDetailsResponse = await app.inject({
    method: 'GET',
    url: `/loans/${automaticLoan.loan.id}`,
    headers: customerAuthorization,
  });

  assertStatus(overdueDetailsResponse, 200);
  assert.equal(overdueDetailsResponse.json().installments[0].status, 'overdue');
  assert.match(overdueDetailsResponse.json().installments[0].due_date, /^\d{4}-\d{2}-\d{2}$/);

  const [firstPaymentResponse, repeatedPaymentResponse] = await Promise.all([
    app.inject({
      method: 'POST',
      url: `/installments/${installmentId}/pay`,
      headers: customerAuthorization,
    }),
    app.inject({
      method: 'POST',
      url: `/installments/${installmentId}/pay`,
      headers: customerAuthorization,
    }),
  ]);

  assertStatus(firstPaymentResponse, 200);
  assertStatus(repeatedPaymentResponse, 200);
  assert.equal(firstPaymentResponse.json().payment.id, repeatedPaymentResponse.json().payment.id);

  const pendingLoanResponse = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: {
      ...customerAuthorization,
      'idempotency-key': '00000000-0000-4000-8000-000000000002',
    },
    payload: {
      amount: 10_000,
      installments: 10,
    },
  });

  assertStatus(pendingLoanResponse, 201);
  const pendingLoan = pendingLoanResponse.json();
  assert.equal(pendingLoan.loan.status, 'pending_review');
  assert.equal(pendingLoan.installments.length, 0);

  const mutableCursorLoanResponse = await app.inject({
    method: 'POST',
    url: '/loans',
    headers: {
      ...customerAuthorization,
      'idempotency-key': '00000000-0000-4000-8000-000000000011',
    },
    payload: {
      amount: 9_000,
      installments: 10,
    },
  });

  assertStatus(mutableCursorLoanResponse, 201);
  assert.equal(mutableCursorLoanResponse.json().loan.status, 'pending_review');

  const firstCustomerLoanPageResponse = await app.inject({
    method: 'GET',
    url: '/loans/my?limit=1',
    headers: customerAuthorization,
  });

  assertStatus(firstCustomerLoanPageResponse, 200);
  assert.equal(firstCustomerLoanPageResponse.json().loans.length, 1);
  assert.equal(typeof firstCustomerLoanPageResponse.json().nextCursor, 'string');

  const secondCustomerLoanPageResponse = await app.inject({
    method: 'GET',
    url: `/loans/my?limit=1&cursor=${firstCustomerLoanPageResponse.json().nextCursor}`,
    headers: customerAuthorization,
  });

  assertStatus(secondCustomerLoanPageResponse, 200);
  assert.equal(secondCustomerLoanPageResponse.json().loans.length, 1);
  assert.notEqual(
    secondCustomerLoanPageResponse.json().loans[0].id,
    firstCustomerLoanPageResponse.json().loans[0].id,
  );

  const forbiddenAdminResponse = await app.inject({
    method: 'GET',
    url: '/admin/loans',
    headers: customerAuthorization,
  });

  assertStatus(forbiddenAdminResponse, 403);

  const firstPendingAdminPageResponse = await app.inject({
    method: 'GET',
    url: '/admin/loans?status=pending_review&limit=1',
    headers: adminAuthorization,
  });

  assertStatus(firstPendingAdminPageResponse, 200);
  assert.equal(firstPendingAdminPageResponse.json().loans.length, 1);
  assert.equal(typeof firstPendingAdminPageResponse.json().nextCursor, 'string');

  const mutableCursorLoanId = firstPendingAdminPageResponse.json().nextCursor as string;
  const expectedNextPendingLoanId = [
    pendingLoan.loan.id,
    mutableCursorLoanResponse.json().loan.id,
  ].find((loanId) => loanId !== mutableCursorLoanId);
  assert.ok(expectedNextPendingLoanId);

  await sql`
    UPDATE loans
    SET status = 'approved'
    WHERE id = ${mutableCursorLoanId}
  `;

  try {
    const secondPendingAdminPageResponse = await app.inject({
      method: 'GET',
      url: `/admin/loans?status=pending_review&limit=1&cursor=${mutableCursorLoanId}`,
      headers: adminAuthorization,
    });

    assertStatus(secondPendingAdminPageResponse, 200);
    assert.deepEqual(
      secondPendingAdminPageResponse.json().loans.map((loan: { id: string }) => loan.id),
      [expectedNextPendingLoanId],
    );
  } finally {
    await sql`
      UPDATE loans
      SET status = 'pending_review'
      WHERE id = ${mutableCursorLoanId}
    `;
  }

  const adminListResponse = await app.inject({
    method: 'GET',
    url: '/admin/loans?status=pending_review',
    headers: adminAuthorization,
  });

  assertStatus(adminListResponse, 200);
  assert.equal(
    adminListResponse.json().loans.some((loan: { id: string }) => loan.id === pendingLoan.loan.id),
    true,
  );
  assert.equal(
    adminListResponse.json().loans.find((loan: { id: string }) => loan.id === pendingLoan.loan.id)
      .user_cpf,
    customer.cpf,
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
    headers: {
      ...customerAuthorization,
      'idempotency-key': '00000000-0000-4000-8000-000000000003',
    },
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

  const [adminOwnedLoan] = await sql`
    INSERT INTO loans (
      user_id,
      amount,
      interest_rate,
      installments,
      installment_value,
      total_payable,
      status,
      decision_reason
    )
    SELECT
      id,
      10000,
      5,
      10,
      1050,
      10500,
      'pending_review',
      'Manual review required.'
    FROM users
    WHERE email = ${admin.email}
    RETURNING id
  `;
  assert.ok(adminOwnedLoan);
  const selfApprovalResponse = await app.inject({
    method: 'PATCH',
    url: `/admin/loans/${adminOwnedLoan.id}/approve`,
    headers: adminAuthorization,
  });

  assertStatus(selfApprovalResponse, 403);
  assert.equal(selfApprovalResponse.json().code, 'LOAN_SELF_REVIEW_FORBIDDEN');

  const openApiResponse = await app.inject({
    method: 'GET',
    url: '/docs/json',
  });

  assertStatus(openApiResponse, 200);
  assert.equal(openApiResponse.json().openapi, '3.0.3');
});
