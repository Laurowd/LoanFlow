import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDatabaseOptions } from './db-config.js';

test('disables prepared statements to survive schema resets in hosted Postgres', () => {
  const options = buildDatabaseOptions({ databaseSsl: 'false' });

  assert.equal(options.prepare, false);
});

test('enables certificate and hostname verification when DATABASE_SSL is true', () => {
  assert.equal(buildDatabaseOptions({ databaseSsl: 'true' }).ssl, 'verify-full');
  assert.equal(buildDatabaseOptions({ databaseSsl: 'false' }).ssl, false);
  assert.equal(buildDatabaseOptions({}).ssl, false);
});

test('honors sslmode=verify-full from DATABASE_URL without a second flag', () => {
  assert.equal(
    buildDatabaseOptions({
      databaseUrl: 'postgresql://user:password@database.example/loans?sslmode=verify-full',
    }).ssl,
    'verify-full',
  );
});

test('rejects TLS downgrade and modes that do not verify the hostname', () => {
  assert.throws(
    () =>
      buildDatabaseOptions({
        databaseUrl: 'postgresql://user:password@database.example/loans?sslmode=verify-full',
        databaseSsl: 'false',
      }),
    /would downgrade TLS/,
  );

  for (const sslMode of ['disable', 'allow', 'prefer', 'require', 'verify-ca']) {
    assert.throws(
      () =>
        buildDatabaseOptions({
          databaseUrl: `postgresql://user:password@database.example/loans?sslmode=${sslMode}`,
        }),
      /is not allowed/,
    );
  }

  assert.throws(
    () => buildDatabaseOptions({ databaseSsl: '1' }),
    /must be either "true" or "false"/,
  );

  assert.throws(
    () =>
      buildDatabaseOptions({
        databaseUrl:
          'postgresql://user:password@database.example/loans?sslmode=verify-full&sslmode=disable',
      }),
    /duplicate sslmode/,
  );

  for (const parameter of ['ssl=verify-full', 'sslrootcert=system', 'SSLMODE=verify-full']) {
    assert.throws(
      () =>
        buildDatabaseOptions({
          databaseUrl: `postgresql://user:password@database.example/loans?${parameter}`,
        }),
      /not supported.*sslmode=verify-full/,
    );
  }
});
