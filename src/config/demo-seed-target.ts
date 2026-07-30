import type { DemoSeedConfig } from './demo-config.js';

export interface DemoSeedTarget {
  hostname: string;
  port: string;
  databaseName: string;
  isDefaultLocalTarget: boolean;
}

const LOCAL_DATABASE_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const EXAMPLE_PASSWORDS = new Set(['ClienteDemo123', 'AdminDemo123']);

function parsePostgresTarget(databaseUrl: string | undefined) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required before provisioning demo data.');
  }

  let target: URL;

  try {
    target = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL before provisioning demo data.');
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

  return { target, databaseName };
}

export function assertDemoSeedAllowed(
  databaseUrl: string | undefined,
  allowDemoSeed: string | undefined,
  config: DemoSeedConfig,
): DemoSeedTarget {
  const { target, databaseName } = parsePostgresTarget(databaseUrl);
  const port = target.port || '5432';
  const isDefaultLocalTarget =
    LOCAL_DATABASE_HOSTS.has(target.hostname) &&
    port === '5433' &&
    target.username === 'loanflow_user' &&
    databaseName === 'loanflow';

  if (allowDemoSeed !== 'true') {
    throw new Error(
      `Refusing to provision demo data in PostgreSQL database "${databaseName}" as user ` +
        `"${target.username || '(missing)'}" on "${target.hostname || '(missing)'}:${port}". ` +
        'Set ALLOW_DEMO_SEED=true only for this command after confirming the dedicated demo target.',
    );
  }

  if (
    !isDefaultLocalTarget &&
    (EXAMPLE_PASSWORDS.has(config.userPassword) || EXAMPLE_PASSWORDS.has(config.adminPassword))
  ) {
    throw new Error(
      'Refusing to use the public example demo passwords outside the default local database. ' +
        'Configure unique DEMO_USER_PASSWORD and DEMO_ADMIN_PASSWORD values.',
    );
  }

  return {
    hostname: target.hostname,
    port,
    databaseName,
    isDefaultLocalTarget,
  };
}
