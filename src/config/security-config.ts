export const minimumJwtSecretBytes = 32;

const rejectedJwtSecrets = new Set([
  'change-me',
  'change-me-in-development',
  'changeme',
  'secret',
  'your-secret',
  'your-secret-key',
]);

export class SecurityConfigurationError extends Error {
  constructor(
    message: string,
    public readonly code: 'JWT_SECRET_MISSING' | 'JWT_SECRET_INVALID',
  ) {
    super(message);
  }
}

export function validateJwtSecret(secret: string | undefined): string {
  if (!secret) {
    throw new SecurityConfigurationError('JWT secret not configured', 'JWT_SECRET_MISSING');
  }

  const trimmedSecret = secret.trim();

  if (
    trimmedSecret !== secret ||
    rejectedJwtSecrets.has(trimmedSecret.toLowerCase()) ||
    Buffer.byteLength(trimmedSecret, 'utf8') < minimumJwtSecretBytes
  ) {
    throw new SecurityConfigurationError(
      `JWT secret must contain at least ${minimumJwtSecretBytes} bytes of non-placeholder data without surrounding whitespace`,
      'JWT_SECRET_INVALID',
    );
  }

  return secret;
}

export function readJwtSecret(
  environment: Record<string, string | undefined> = process.env,
): string {
  return validateJwtSecret(environment.JWT_SECRET);
}
