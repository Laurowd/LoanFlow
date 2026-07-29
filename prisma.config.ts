import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

function getDatabaseUrl() {
  const databaseUrl = env('DATABASE_URL');

  if (process.env.DATABASE_SSL !== 'true') {
    return databaseUrl;
  }

  const url = new URL(databaseUrl);

  if (!url.searchParams.has('sslmode')) {
    url.searchParams.set('sslmode', 'require');
  }

  return url.toString();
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
