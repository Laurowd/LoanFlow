interface DatabaseEnvironment {
  databaseUrl?: string | undefined;
  databaseSsl?: string | undefined;
}

interface DatabaseOptions {
  ssl: 'verify-full' | false;
  prepare: false;
}

export function buildDatabaseOptions(env: DatabaseEnvironment): DatabaseOptions {
  if (env.databaseSsl !== undefined && env.databaseSsl !== 'true' && env.databaseSsl !== 'false') {
    throw new Error('DATABASE_SSL must be either "true" or "false" when provided.');
  }

  let sslMode: string | null = null;

  if (env.databaseUrl) {
    let databaseUrl: URL;

    try {
      databaseUrl = new URL(env.databaseUrl);
    } catch {
      throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
    }

    const unsupportedTlsParameter = [...databaseUrl.searchParams.keys()].find(
      (parameter) => parameter !== 'sslmode' && parameter.toLowerCase().startsWith('ssl'),
    );

    if (unsupportedTlsParameter) {
      throw new Error(
        `DATABASE_URL parameter "${unsupportedTlsParameter}" is not supported. ` +
          'Use only sslmode=verify-full for TLS.',
      );
    }

    const sslModes = databaseUrl.searchParams.getAll('sslmode').map((mode) => mode.toLowerCase());

    if (sslModes.length > 1) {
      throw new Error('DATABASE_URL must not contain duplicate sslmode parameters.');
    }

    sslMode = sslModes[0] ?? null;
  }

  if (sslMode !== null && sslMode !== 'verify-full') {
    throw new Error(
      `DATABASE_URL sslmode=${sslMode} is not allowed. Use sslmode=verify-full or omit sslmode for local development.`,
    );
  }

  if (env.databaseSsl === 'false' && sslMode === 'verify-full') {
    throw new Error(
      'DATABASE_SSL=false conflicts with DATABASE_URL sslmode=verify-full and would downgrade TLS.',
    );
  }

  const useSsl = env.databaseSsl === 'true' || sslMode === 'verify-full';

  return {
    ssl: useSsl ? 'verify-full' : false,
    prepare: false,
  };
}
