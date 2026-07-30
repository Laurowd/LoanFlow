import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import {
  assertLegacySchemaFingerprint,
  type LegacySchemaFingerprint,
} from '../config/legacy-schema-fingerprint.js';
import {
  assertAppliedMigrationIntegrity,
  planSafeMigrationDeploy,
  publishedMigrations,
  type LocalMigrationRecord,
  type MigrationHistoryRecord,
} from '../config/migration-deploy.js';
import { sql } from '../database/db.js';

const coreTableNames = ['users', 'loans', 'loan_installments', 'payments'];
const enumTypeNames = ['user_role', 'loan_status', 'installment_status'];

function runPrisma(args: string[]) {
  const executable = process.platform === 'win32' ? 'prisma.cmd' : 'prisma';

  return new Promise<void>((resolve, reject) => {
    const child = spawn(executable, args, {
      env: process.env,
      stdio: 'inherit',
    });

    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`Prisma Migrate was interrupted by signal ${signal}.`));
        return;
      }

      if (code !== 0) {
        reject(new Error(`Prisma Migrate exited with status ${code ?? 'unknown'}.`));
        return;
      }

      resolve();
    });
  });
}

async function readLocalMigrations(): Promise<LocalMigrationRecord[]> {
  const migrationsUrl = new URL('../../prisma/migrations/', import.meta.url);
  const entries = await readdir(migrationsUrl, { withFileTypes: true });
  const migrations: LocalMigrationRecord[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const contents = await readFile(new URL(`${entry.name}/migration.sql`, migrationsUrl));
    migrations.push({
      name: entry.name,
      checksum: createHash('sha256').update(contents).digest('hex'),
    });
  }

  return migrations.sort((left, right) => left.name.localeCompare(right.name));
}

function assertPublishedFilesUnchanged(localMigrations: LocalMigrationRecord[]) {
  const localByName = new Map(
    localMigrations.map((migration) => [migration.name, migration.checksum]),
  );

  for (const migration of [publishedMigrations.baseline, publishedMigrations.legacyHardening]) {
    const checksum = localByName.get(migration.name);

    if (checksum !== migration.checksum) {
      throw new Error(
        `Published migration "${migration.name}" was modified. Expected checksum ` +
          `"${migration.checksum}", received "${checksum ?? 'missing file'}".`,
      );
    }
  }
}

async function inspectMigrationState(adoptionRequested: boolean) {
  const [historyTable] = await sql<{ history_table: string | null }[]>`
    SELECT to_regclass('public._prisma_migrations')::TEXT AS history_table
  `;
  const existingCoreTables = await sql<{ table_name: string }[]>`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = current_schema()
      AND table_name = ANY(${coreTableNames})
    ORDER BY table_name
  `;

  let migrations: MigrationHistoryRecord[] = [];

  if (historyTable?.history_table) {
    const rows = await sql<
      {
        migration_name: string;
        checksum: string;
        finished_at: Date | null;
        rolled_back_at: Date | null;
      }[]
    >`
      SELECT migration_name, checksum, finished_at, rolled_back_at
      FROM "_prisma_migrations"
      ORDER BY started_at
    `;
    migrations = rows.map((migration) => ({
      name: migration.migration_name,
      checksum: migration.checksum,
      finished: migration.finished_at !== null,
      rolledBack: migration.rolled_back_at !== null,
    }));
  }

  return {
    historyExists: Boolean(historyTable?.history_table),
    existingCoreTables: existingCoreTables.map((table) => table.table_name),
    migrations,
    adoptionRequested,
  };
}

async function inspectLegacySchemaFingerprint(): Promise<LegacySchemaFingerprint> {
  const columns = await sql<
    {
      table_name: string;
      column_name: string;
      data_type: string;
      udt_name: string;
      character_maximum_length: number | null;
      numeric_precision: number | null;
      numeric_scale: number | null;
      datetime_precision: number | null;
      is_nullable: 'YES' | 'NO';
      column_default: string | null;
    }[]
  >`
    SELECT
      table_name,
      column_name,
      data_type,
      udt_name,
      character_maximum_length,
      numeric_precision,
      numeric_scale,
      datetime_precision,
      is_nullable,
      column_default
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = ANY(${coreTableNames})
    ORDER BY table_name, ordinal_position
  `;
  const constraints = await sql<
    {
      table_name: string;
      constraint_name: string;
      constraint_type: 'p' | 'f';
      definition: string;
    }[]
  >`
    SELECT
      relation.relname AS table_name,
      constraint_record.conname AS constraint_name,
      constraint_record.contype AS constraint_type,
      pg_get_constraintdef(constraint_record.oid, true) AS definition
    FROM pg_constraint AS constraint_record
    INNER JOIN pg_class AS relation
      ON relation.oid = constraint_record.conrelid
    INNER JOIN pg_namespace AS namespace
      ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = current_schema()
      AND relation.relname = ANY(${coreTableNames})
      AND constraint_record.contype IN ('p', 'f')
    ORDER BY relation.relname, constraint_record.conname
  `;
  const indexes = await sql<
    {
      table_name: string;
      index_name: string;
      is_unique: boolean;
      is_primary: boolean;
      is_valid: boolean;
      is_ready: boolean;
      is_live: boolean;
      keys: string;
      predicate: string | null;
    }[]
  >`
    SELECT
      relation.relname AS table_name,
      index_relation.relname AS index_name,
      index_record.indisunique AS is_unique,
      index_record.indisprimary AS is_primary,
      index_record.indisvalid AS is_valid,
      index_record.indisready AS is_ready,
      index_record.indislive AS is_live,
      string_agg(
        pg_get_indexdef(index_record.indexrelid, key_position.position, true),
        ',' ORDER BY key_position.position
      ) AS keys,
      pg_get_expr(index_record.indpred, index_record.indrelid) AS predicate
    FROM pg_index AS index_record
    INNER JOIN pg_class AS relation
      ON relation.oid = index_record.indrelid
    INNER JOIN pg_namespace AS namespace
      ON namespace.oid = relation.relnamespace
    INNER JOIN pg_class AS index_relation
      ON index_relation.oid = index_record.indexrelid
    CROSS JOIN LATERAL generate_series(
      1,
      index_record.indnkeyatts
    ) AS key_position(position)
    WHERE namespace.nspname = current_schema()
      AND relation.relname = ANY(${coreTableNames})
    GROUP BY
      relation.relname,
      index_relation.relname,
      index_record.indisunique,
      index_record.indisprimary,
      index_record.indisvalid,
      index_record.indisready,
      index_record.indislive,
      index_record.indpred,
      index_record.indrelid
    ORDER BY relation.relname, index_relation.relname
  `;
  const enumValues = await sql<
    {
      type_name: string;
      enum_label: string;
      enum_order: number;
    }[]
  >`
    SELECT
      type_record.typname AS type_name,
      enum_record.enumlabel AS enum_label,
      enum_record.enumsortorder AS enum_order
    FROM pg_type AS type_record
    INNER JOIN pg_enum AS enum_record
      ON enum_record.enumtypid = type_record.oid
    INNER JOIN pg_namespace AS namespace
      ON namespace.oid = type_record.typnamespace
    WHERE namespace.nspname = current_schema()
      AND type_record.typname = ANY(${enumTypeNames})
    ORDER BY type_record.typname, enum_record.enumsortorder
  `;

  return {
    columns: columns.map((column) => ({
      tableName: column.table_name,
      columnName: column.column_name,
      dataType: column.data_type,
      udtName: column.udt_name,
      characterMaximumLength: column.character_maximum_length,
      numericPrecision: column.numeric_precision,
      numericScale: column.numeric_scale,
      datetimePrecision: column.datetime_precision,
      nullable: column.is_nullable === 'YES',
      columnDefault: column.column_default,
    })),
    constraints: constraints.map((constraint) => ({
      tableName: constraint.table_name,
      name: constraint.constraint_name,
      type: constraint.constraint_type,
      definition: constraint.definition,
    })),
    indexes: indexes.map((index) => ({
      tableName: index.table_name,
      name: index.index_name,
      unique: index.is_unique,
      primary: index.is_primary,
      valid: index.is_valid,
      ready: index.is_ready,
      live: index.is_live,
      keys: index.keys,
      predicate: index.predicate,
    })),
    enumValues: enumValues.map((value) => ({
      typeName: value.type_name,
      label: value.enum_label,
      order: Number(value.enum_order),
    })),
  };
}

async function deployMigrations() {
  const adoptionRequested = process.argv.includes('--adopt-legacy');
  const localMigrations = await readLocalMigrations();
  assertPublishedFilesUnchanged(localMigrations);
  const state = await inspectMigrationState(adoptionRequested);
  assertAppliedMigrationIntegrity(state.migrations, localMigrations);
  const plan = planSafeMigrationDeploy(state);

  if (plan.migrationsToResolve.length > 0) {
    const fingerprint = await inspectLegacySchemaFingerprint();
    const matchedFingerprint = assertLegacySchemaFingerprint(fingerprint);
    console.log(`Verified legacy schema fingerprint: ${matchedFingerprint}`);
  }

  await sql.end({ timeout: 5 });

  for (const migration of plan.migrationsToResolve) {
    console.log(`Adopting published migration metadata: ${migration}`);
    await runPrisma(['migrate', 'resolve', '--applied', migration]);
  }

  await runPrisma(['migrate', 'deploy']);
}

deployMigrations().catch(async (error: unknown) => {
  await sql.end({ timeout: 5 }).catch(() => undefined);
  const message = error instanceof Error ? error.message : 'Unknown migration deployment error.';
  console.error(`Refusing unsafe migration deployment: ${message}`);
  process.exitCode = 1;
});
