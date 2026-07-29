export interface DatabaseResetTarget {
  hostname: string;
  databaseName: string;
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

  const databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, ''));
  const isSafeLocalTarget =
    LOCAL_DATABASE_HOSTS.has(target.hostname) && databaseName === 'loanflow';
  const usesExplicitOverride = allowDatabaseReset === 'true';

  if (!isSafeLocalTarget && !usesExplicitOverride) {
    throw new Error(
      `Refusing to reset PostgreSQL database "${databaseName || '(missing)'}" on host ` +
        `"${target.hostname || '(missing)'}". Automatic reset is allowed only for the local ` +
        `"loanflow" database. Set ALLOW_DATABASE_RESET=true only after confirming the target.`,
    );
  }

  return {
    hostname: target.hostname,
    databaseName,
    usesExplicitOverride: !isSafeLocalTarget && usesExplicitOverride,
  };
}
