import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fastify from 'fastify';
import { adminMiddleware } from './admin-middleware.js';
import { clientMiddleware } from './client-middleware.js';

function buildRoleApp(role: 'user' | 'admin') {
  const app = Fastify({ logger: false });

  async function identify(request: Parameters<typeof clientMiddleware>[0]) {
    request.user = {
      userId: 'd9ef4dd2-77f0-4b52-b538-d623cf6a0881',
      role,
    };
  }

  app.get('/client', { preHandler: [identify, clientMiddleware] }, async () => ({
    authorized: true,
  }));
  app.get('/admin', { preHandler: [identify, adminMiddleware] }, async () => ({
    authorized: true,
  }));

  return app;
}

test('enforces the client/admin role matrix', async (context) => {
  const clientApp = buildRoleApp('user');
  const adminApp = buildRoleApp('admin');
  context.after(async () => {
    await Promise.all([clientApp.close(), adminApp.close()]);
  });

  const [clientOnClient, clientOnAdmin, adminOnClient, adminOnAdmin] = await Promise.all([
    clientApp.inject({ method: 'GET', url: '/client' }),
    clientApp.inject({ method: 'GET', url: '/admin' }),
    adminApp.inject({ method: 'GET', url: '/client' }),
    adminApp.inject({ method: 'GET', url: '/admin' }),
  ]);

  assert.equal(clientOnClient.statusCode, 200);
  assert.equal(clientOnAdmin.statusCode, 403);
  assert.equal(clientOnAdmin.json().code, 'FORBIDDEN');
  assert.equal(adminOnClient.statusCode, 403);
  assert.equal(adminOnClient.json().code, 'FORBIDDEN');
  assert.equal(adminOnAdmin.statusCode, 200);
});
