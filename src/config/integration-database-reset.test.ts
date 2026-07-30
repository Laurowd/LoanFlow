import assert from 'node:assert/strict';
import test from 'node:test';
import { assertIntegrationDatabaseResetAllowed } from './integration-database-reset.js';

test('allows explicitly confirmed disposable databases on known local hosts', () => {
  const localhost = assertIntegrationDatabaseResetAllowed(
    'postgresql://user:password@localhost:5432/loanflow_test',
    'true',
  );
  const ipv4 = assertIntegrationDatabaseResetAllowed(
    'postgres://user:password@127.0.0.1:5432/loanflow_test',
    'true',
  );
  const ipv6 = assertIntegrationDatabaseResetAllowed(
    'postgresql://user:password@[::1]:5432/loanflow_test',
    'true',
  );

  assert.deepEqual(localhost, {
    hostname: 'localhost',
    databaseName: 'loanflow_test',
  });
  assert.equal(ipv4.hostname, '127.0.0.1');
  assert.ok(ipv6.hostname === '::1' || ipv6.hostname === '[::1]');
});

test('requires explicit confirmation even for a local database ending in _test', () => {
  const databaseUrl = 'postgresql://user:password@127.0.0.1:5432/loanflow_test';

  for (const confirmation of [undefined, 'false', 'TRUE']) {
    assert.throws(
      () => assertIntegrationDatabaseResetAllowed(databaseUrl, confirmation),
      /ALLOW_INTEGRATION_DATABASE_RESET=true/,
    );
  }
});

test('refuses a remote database even when its name and confirmation look safe', () => {
  assert.throws(
    () =>
      assertIntegrationDatabaseResetAllowed(
        'postgresql://user:password@db.example.com:5432/loanflow_test',
        'true',
      ),
    /non-local host "db\.example\.com"/,
  );
});

test('refuses a local database whose name does not end in _test', () => {
  assert.throws(
    () =>
      assertIntegrationDatabaseResetAllowed(
        'postgresql://user:password@localhost:5432/loanflow',
        'true',
      ),
    /database ending in "_test"/,
  );
});

test('rejects missing, malformed, non-PostgreSQL, and ambiguous database URLs', () => {
  assert.throws(
    () => assertIntegrationDatabaseResetAllowed(undefined, 'true'),
    /DATABASE_URL is required/,
  );
  assert.throws(
    () => assertIntegrationDatabaseResetAllowed('not a url', 'true'),
    /valid PostgreSQL URL/,
  );
  assert.throws(
    () => assertIntegrationDatabaseResetAllowed('https://localhost/loanflow_test', 'true'),
    /postgres:\/\/ or postgresql:\/\//,
  );
  assert.throws(
    () =>
      assertIntegrationDatabaseResetAllowed('postgresql://user:password@localhost:5432/', 'true'),
    /exactly one integration test database/,
  );
});
