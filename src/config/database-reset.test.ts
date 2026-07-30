import test from 'node:test';
import assert from 'node:assert/strict';
import { assertDatabaseResetAllowed } from './database-reset.js';

test('allows the exact Compose target only with explicit confirmation', () => {
  const localhost = assertDatabaseResetAllowed(
    'postgresql://loanflow_user:password@localhost:5433/loanflow',
    'true',
  );

  assert.equal(localhost.isDefaultLocalTarget, true);
  assert.equal(localhost.usesExplicitOverride, false);
});

test('requires explicit confirmation even for the exact Compose target', () => {
  assert.throws(
    () =>
      assertDatabaseResetAllowed(
        'postgresql://loanflow_user:password@localhost:5433/loanflow',
        undefined,
      ),
    /ALLOW_DATABASE_RESET=true/,
  );
});

test('treats a different port, user, database, or remote host as an override target', () => {
  const localVariants = [
    'postgresql://loanflow_user:password@localhost:5432/loanflow',
    'postgresql://another_user:password@localhost:5433/loanflow',
    'postgresql://loanflow_user:password@localhost:5433/postgres',
  ];

  for (const url of localVariants) {
    const target = assertDatabaseResetAllowed(url, 'true');
    assert.equal(target.isDefaultLocalTarget, false);
    assert.equal(target.usesExplicitOverride, true);
  }

  const remoteUrl = 'postgresql://user:password@db.example.com:5432/loanflow';

  assert.throws(
    () => assertDatabaseResetAllowed(remoteUrl, 'TRUE'),
    /Set ALLOW_DATABASE_RESET=true/,
  );

  const target = assertDatabaseResetAllowed(remoteUrl, 'true');
  assert.equal(target.hostname, 'db.example.com');
  assert.equal(target.databaseName, 'loanflow');
  assert.equal(target.port, '5432');
  assert.equal(target.usesExplicitOverride, true);
});

test('rejects missing, malformed, and non-PostgreSQL URLs', () => {
  assert.throws(() => assertDatabaseResetAllowed(undefined, undefined), /DATABASE_URL is required/);
  assert.throws(() => assertDatabaseResetAllowed('not a url', undefined), /valid PostgreSQL URL/);
  assert.throws(
    () => assertDatabaseResetAllowed('https://localhost/loanflow', undefined),
    /postgres:\/\/ or postgresql:\/\//,
  );
  assert.throws(
    () => assertDatabaseResetAllowed('postgresql://loanflow_user@localhost:5433/', 'true'),
    /exactly one database/,
  );
});
