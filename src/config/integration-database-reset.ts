export interface IntegrationDatabaseResetTarget {
  hostname: string;
  databaseName: string;
}

const ALLOWED_INTEGRATION_DATABASE_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function assertIntegrationDatabaseResetAllowed(
  databaseUrl: string | undefined,
  allowIntegrationDatabaseReset: string | undefined,
): IntegrationDatabaseResetTarget {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required before running integration tests.');
  }

  let target: URL;

  try {
    target = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL for integration tests.');
  }

  if (target.protocol !== 'postgres:' && target.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use the postgres:// or postgresql:// protocol.');
  }

  let databaseName: string;

  try {
    databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));
  } catch {
    throw new Error('DATABASE_URL contains an invalid encoded database name.');
  }

  if (!databaseName || databaseName.includes('/')) {
    throw new Error('DATABASE_URL must identify exactly one integration test database.');
  }

  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Integration tests require a disposable database ending in "_test"; received "${databaseName}".`,
    );
  }

  if (!ALLOWED_INTEGRATION_DATABASE_HOSTS.has(target.hostname)) {
    throw new Error(
      `Refusing to truncate integration database "${databaseName}" on non-local host ` +
        `"${target.hostname || '(missing)'}".`,
    );
  }

  if (allowIntegrationDatabaseReset !== 'true') {
    throw new Error(
      'Refusing to truncate the integration database without ' +
        'ALLOW_INTEGRATION_DATABASE_RESET=true.',
    );
  }

  return {
    hostname: target.hostname,
    databaseName,
  };
}
