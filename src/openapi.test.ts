import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { buildApp } from './app.js';

const app = buildApp({ logger: false });

after(async () => {
  await app.close();
});

const expectedPaths = [
  '/',
  '/admin/loans',
  '/admin/loans/{id}',
  '/admin/loans/{id}/approve',
  '/admin/loans/{id}/reject',
  '/auth/login',
  '/installments/{id}/pay',
  '/loans',
  '/loans/my',
  '/loans/simulate',
  '/loans/{id}',
  '/me',
  '/users',
];

test('serves a complete OpenAPI document', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/docs/json',
  });

  assert.equal(response.statusCode, 200);

  const document = response.json();
  assert.equal(document.openapi, '3.0.3');
  assert.equal(document.info.title, 'LoanFlow API');
  assert.deepEqual(Object.keys(document.paths).sort(), expectedPaths.sort());
  assert.deepEqual(document.components.securitySchemes.bearerAuth, {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'Informe o token retornado por POST /auth/login.',
  });

  const operationIds = new Set<string>();

  for (const pathItem of Object.values(document.paths) as Array<Record<string, unknown>>) {
    for (const operation of Object.values(pathItem) as Array<Record<string, unknown>>) {
      assert.equal(typeof operation.operationId, 'string');
      assert.equal(typeof operation.summary, 'string');
      assert.ok(Array.isArray(operation.tags));
      assert.equal(operationIds.has(operation.operationId as string), false);
      operationIds.add(operation.operationId as string);
    }
  }

  assert.equal(operationIds.size, expectedPaths.length);
});

test('documents public and bearer-protected operations correctly', async () => {
  await app.ready();
  const document = app.swagger();

  assert.equal(document.paths?.['/']?.get?.security, undefined);
  assert.equal(document.paths?.['/auth/login']?.post?.security, undefined);
  assert.equal(document.paths?.['/users']?.post?.security, undefined);
  assert.deepEqual(document.paths?.['/loans']?.post?.security, [
    {
      bearerAuth: [],
    },
  ]);
  assert.deepEqual(document.paths?.['/admin/loans']?.get?.security, [
    {
      bearerAuth: [],
    },
  ]);
});

test('serves Swagger UI without exposing documentation routes in the API spec', async () => {
  const response = await app.inject({
    method: 'GET',
    url: '/docs/',
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Swagger UI/);

  const document = app.swagger();
  assert.equal(document.paths?.['/docs/json'], undefined);
  assert.equal(document.paths?.['/docs/yaml'], undefined);
});
