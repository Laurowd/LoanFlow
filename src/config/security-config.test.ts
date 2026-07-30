import assert from 'node:assert/strict';
import test from 'node:test';
import {
  minimumJwtSecretBytes,
  readJwtSecret,
  SecurityConfigurationError,
  validateJwtSecret,
} from './security-config.js';

const strongSecret = 'loanflow-test-secret-with-at-least-32-bytes';

test('accepts a JWT secret with sufficient entropy capacity', () => {
  assert.equal(validateJwtSecret(strongSecret), strongSecret);
  assert.equal(readJwtSecret({ JWT_SECRET: strongSecret }), strongSecret);
  assert.ok(Buffer.byteLength(strongSecret, 'utf8') >= minimumJwtSecretBytes);
});

test('rejects missing, short and documented placeholder JWT secrets', () => {
  for (const secret of [
    undefined,
    'short-secret',
    'change-me-in-development',
    ' '.repeat(minimumJwtSecretBytes),
    ` ${strongSecret}`,
  ]) {
    assert.throws(
      () => validateJwtSecret(secret),
      (error: unknown) =>
        error instanceof SecurityConfigurationError &&
        (error.code === 'JWT_SECRET_MISSING' || error.code === 'JWT_SECRET_INVALID'),
    );
  }
});
