import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

function getDatabaseUrl() {
  const databaseUrl = env('DATABASE_URL');
  const databaseSsl = process.env.DATABASE_SSL;
  const url = new URL(databaseUrl);
  const unsupportedTlsParameter = [...url.searchParams.keys()].find(
    (parameter) => parameter !== 'sslmode' && parameter.toLowerCase().startsWith('ssl'),
  );
  const sslModes = url.searchParams.getAll('sslmode').map((mode) => mode.toLowerCase());
  const sslMode = sslModes[0] ?? null;

  if (databaseSsl !== undefined && databaseSsl !== 'true' && databaseSsl !== 'false') {
    throw new Error('DATABASE_SSL must be either "true" or "false" when provided.');
  }

  if (unsupportedTlsParameter) {
    throw new Error(
      `DATABASE_URL parameter "${unsupportedTlsParameter}" is not supported. ` +
        'Use only sslmode=verify-full for TLS.',
    );
  }

  if (sslModes.length > 1) {
    throw new Error('DATABASE_URL must not contain duplicate sslmode parameters.');
  }

  if (sslMode !== null && sslMode !== 'verify-full') {
    throw new Error(
      `DATABASE_URL sslmode=${sslMode} is not allowed. Use sslmode=verify-full or omit sslmode for local development.`,
    );
  }

  if (databaseSsl === 'false' && sslMode === 'verify-full') {
    throw new Error(
      'DATABASE_SSL=false conflicts with DATABASE_URL sslmode=verify-full and would downgrade TLS.',
    );
  }

  if (databaseSsl === 'true') {
    url.searchParams.set('sslmode', 'verify-full');
    return url.toString();
  }

  return databaseUrl;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: getDatabaseUrl(),
  },
});
