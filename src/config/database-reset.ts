export interface DatabaseResetTarget {
  hostname: string;
  port: string;
  databaseName: string;
  isDefaultLocalTarget: boolean;
  usesExplicitOverride: boolean;
}

const LOCAL_DATABASE_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function assertDatabaseResetAllowed(
  databaseUrl: string | undefined,
  allowDatabaseReset: string | undefined,
): DatabaseResetTarget {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required before resetting the database.');
  }

  let target: URL;

  try {
    target = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL before resetting the database.');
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
    throw new Error('DATABASE_URL must identify exactly one database.');
  }

  const port = target.port || '5432';
  const isDefaultLocalTarget =
    LOCAL_DATABASE_HOSTS.has(target.hostname) &&
    port === '5433' &&
    target.username === 'loanflow_user' &&
    databaseName === 'loanflow';
  const isExplicitlyConfirmed = allowDatabaseReset === 'true';

  if (!isExplicitlyConfirmed) {
    throw new Error(
      `Refusing to reset PostgreSQL database "${databaseName || '(missing)'}" as user ` +
        `"${target.username || '(missing)'}" on "${target.hostname || '(missing)'}:${port}". ` +
        'Set ALLOW_DATABASE_RESET=true only for the command after confirming the exact target.',
    );
  }

  return {
    hostname: target.hostname,
    port,
    databaseName,
    isDefaultLocalTarget,
    usesExplicitOverride: !isDefaultLocalTarget,
  };
}
