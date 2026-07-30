import assert from 'node:assert/strict';
import test from 'node:test';
import type { DemoSeedConfig } from './demo-config.js';
import { assertDemoSeedAllowed } from './demo-seed-target.js';

const exampleConfig: DemoSeedConfig = {
  userEmail: 'cliente@loanflow.demo',
  userPassword: 'ClienteDemo123',
  adminEmail: 'admin@loanflow.demo',
  adminPassword: 'AdminDemo123',
};

test('requires explicit confirmation even on the exact Compose database target', () => {
  assert.throws(
    () =>
      assertDemoSeedAllowed(
        'postgresql://loanflow_user:password@localhost:5433/loanflow',
        undefined,
        exampleConfig,
      ),
    /ALLOW_DEMO_SEED=true/,
  );

  const target = assertDemoSeedAllowed(
    'postgresql://loanflow_user:password@localhost:5433/loanflow',
    'true',
    exampleConfig,
  );

  assert.equal(target.isDefaultLocalTarget, true);
});

test('requires explicit confirmation when host, port, user, or database differs', () => {
  const urls = [
    'postgresql://loanflow_user:password@db.example.com:5432/loanflow',
    'postgresql://loanflow_user:password@localhost:5432/loanflow',
    'postgresql://another_user:password@localhost:5433/loanflow',
    'postgresql://loanflow_user:password@localhost:5433/another_database',
  ];

  for (const url of urls) {
    assert.throws(
      () => assertDemoSeedAllowed(url, undefined, exampleConfig),
      /ALLOW_DEMO_SEED=true/,
    );
  }
});

test('refuses public example passwords on a non-local target even with confirmation', () => {
  assert.throws(
    () =>
      assertDemoSeedAllowed(
        'postgresql://demo_user:password@db.example.com:5432/loanflow_demo',
        'true',
        exampleConfig,
      ),
    /public example demo passwords/,
  );
});

test('accepts explicitly confirmed non-local demo targets with unique passwords', () => {
  const target = assertDemoSeedAllowed(
    'postgresql://demo_user:password@db.example.com:5432/loanflow_demo',
    'true',
    {
      ...exampleConfig,
      userPassword: 'unique-user-password',
      adminPassword: 'unique-admin-password',
    },
  );

  assert.equal(target.isDefaultLocalTarget, false);
  assert.equal(target.databaseName, 'loanflow_demo');
});
