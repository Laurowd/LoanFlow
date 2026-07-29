import test from 'node:test';
import assert from 'node:assert/strict';
import { assertDatabaseResetAllowed } from './database-reset.js';

test('allows the dedicated loanflow database on local hosts without an override', () => {
  const localhost = assertDatabaseResetAllowed(
    'postgresql://user:password@localhost:5433/loanflow',
    undefined,
  );
  const ipv4 = assertDatabaseResetAllowed(
    'postgres://user:password@127.0.0.1:5433/loanflow',
    'false',
  );
  const ipv6 = assertDatabaseResetAllowed(
    'postgresql://user:password@[::1]:5433/loanflow',
    undefined,
  );

  assert.equal(localhost.usesExplicitOverride, false);
  assert.equal(ipv4.usesExplicitOverride, false);
  assert.equal(ipv6.usesExplicitOverride, false);
});

test('refuses a different local database unless the override is explicit', () => {
  assert.throws(
    () =>
      assertDatabaseResetAllowed(
        'postgresql://user:password@localhost:5433/postgres',
        undefined,
      ),
    /Refusing to reset PostgreSQL database "postgres"/,
  );
});

test('refuses a remote target by default and accepts only the exact true override', () => {
  const remoteUrl = 'postgresql://user:password@db.example.com:5432/loanflow';

  assert.throws(
    () => assertDatabaseResetAllowed(remoteUrl, 'TRUE'),
    /Set ALLOW_DATABASE_RESET=true/,
  );

  const target = assertDatabaseResetAllowed(remoteUrl, 'true');
  assert.equal(target.hostname, 'db.example.com');
  assert.equal(target.databaseName, 'loanflow');
  assert.equal(target.usesExplicitOverride, true);
});

test('rejects missing, malformed, and non-PostgreSQL URLs', () => {
  assert.throws(
    () => assertDatabaseResetAllowed(undefined, undefined),
    /DATABASE_URL is required/,
  );
  assert.throws(
    () => assertDatabaseResetAllowed('not a url', undefined),
    /valid PostgreSQL URL/,
  );
  assert.throws(
    () => assertDatabaseResetAllowed('https://localhost/loanflow', undefined),
    /postgres:\/\/ or postgresql:\/\//,
  );
});
