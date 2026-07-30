import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDatabaseOptions } from './db-config.js';

test('disables prepared statements to survive schema resets in hosted Postgres', () => {
  const options = buildDatabaseOptions({ databaseSsl: 'false' });

  assert.equal(options.prepare, false);
});

test('enables ssl only when DATABASE_SSL is true', () => {
  assert.equal(buildDatabaseOptions({ databaseSsl: 'true' }).ssl, 'require');
  assert.equal(buildDatabaseOptions({ databaseSsl: 'false' }).ssl, false);
  assert.equal(buildDatabaseOptions({}).ssl, false);
});
