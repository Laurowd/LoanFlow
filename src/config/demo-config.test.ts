import assert from 'node:assert/strict';
import test from 'node:test';
import { readDemoSeedConfig } from './demo-config.js';

const validEnvironment = {
  DEMO_MODE: 'true',
  DEMO_USER_EMAIL: 'cliente@loanflow.demo',
  DEMO_USER_PASSWORD: 'ClienteDemo123',
  DEMO_ADMIN_EMAIL: 'admin@loanflow.demo',
  DEMO_ADMIN_PASSWORD: 'AdminDemo123',
};

test('reads and normalizes a complete demo configuration', () => {
  const config = readDemoSeedConfig({
    ...validEnvironment,
    DEMO_USER_EMAIL: ' Cliente@LoanFlow.demo ',
  });

  assert.equal(config.userEmail, 'cliente@loanflow.demo');
  assert.equal(config.adminEmail, 'admin@loanflow.demo');
});

test('fails clearly when demo mode is disabled', () => {
  assert.throws(
    () => readDemoSeedConfig({ ...validEnvironment, DEMO_MODE: 'false' }),
    /Demo seed is disabled/,
  );
});

test('lists missing credentials without exposing passwords', () => {
  assert.throws(
    () => readDemoSeedConfig({ DEMO_MODE: 'true' }),
    /DEMO_USER_EMAIL, DEMO_USER_PASSWORD, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD/,
  );
});
