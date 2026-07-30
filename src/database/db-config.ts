interface DatabaseEnvironment {
  databaseSsl?: string | undefined;
}

interface DatabaseOptions {
  ssl: 'require' | false;
  prepare: false;
}

export function buildDatabaseOptions(env: DatabaseEnvironment): DatabaseOptions {
  const useSsl = env.databaseSsl === 'true';

  return {
    ssl: useSsl ? 'require' : false,
    prepare: false,
  };
}
