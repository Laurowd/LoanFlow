import postgres from 'postgres';
import 'dotenv/config';
import { buildDatabaseOptions } from './db-config.js';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}

export const sql = postgres(
  databaseUrl,
  buildDatabaseOptions({
    databaseUrl,
    databaseSsl: process.env.DATABASE_SSL,
  }),
);
