import postgres from 'postgres';
import 'dotenv/config';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}

const useSsl = process.env.DATABASE_SSL === 'true';

export const sql = postgres(databaseUrl, {
  ssl: useSsl ? 'require' : false,
});
