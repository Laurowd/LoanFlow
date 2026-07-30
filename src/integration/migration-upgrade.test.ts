import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import postgres from 'postgres';
import { assertIntegrationDatabaseResetAllowed } from '../config/integration-database-reset.js';
import { publishedMigrations } from '../config/migration-deploy.js';
import { DemoSeedRepository, type DemoSeedSql } from '../repositories/demo-seed-repository.js';

const databaseUrl = process.env.DATABASE_URL;
assertIntegrationDatabaseResetAllowed(databaseUrl, process.env.ALLOW_INTEGRATION_DATABASE_RESET);

const adminSql = postgres(databaseUrl!, { prepare: false });
const restrictedRole = 'loanflow_migrator_ci';
const restrictedPassword = 'migration-test-only-password';
const baselineUrl = new URL(
  '../../prisma/migrations/20260729000000_baseline/migration.sql',
  import.meta.url,
);

function run(command: string, args: string[], environment: NodeJS.ProcessEnv = process.env) {
  return new Promise<{ code: number; output: string }>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      env: environment,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';

    child.stdout.on('data', (chunk) => {
      output += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      output += String(chunk);
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`${command} was interrupted by signal ${signal}.`));
        return;
      }

      resolve({ code: code ?? 1, output });
    });
  });
}

function runNpm(script: string, database = databaseUrl!) {
  const executable = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  return run(executable, ['run', script], {
    ...process.env,
    DATABASE_URL: database,
  });
}

function runPrisma(args: string[], database = databaseUrl!) {
  const executable = process.platform === 'win32' ? 'prisma.cmd' : 'prisma';
  return run(executable, args, {
    ...process.env,
    DATABASE_URL: database,
  });
}

async function resetSchema(owner?: string) {
  let schemaOwner = owner;

  if (!schemaOwner) {
    const [currentUser] = await adminSql<{ current_user: string }[]>`
      SELECT current_user
    `;
    assert.ok(currentUser);
    schemaOwner = currentUser.current_user;
  }

  await adminSql.unsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await adminSql.unsafe(
    `CREATE SCHEMA public AUTHORIZATION "${schemaOwner.replaceAll('"', '""')}"`,
  );
}

async function applyBaselineSql(database = databaseUrl!) {
  const baseline = await readFile(baselineUrl, 'utf8');
  const target = postgres(database, { prepare: false });

  try {
    await target.unsafe(baseline);
  } finally {
    await target.end();
  }
}

async function applyBaseline(database = databaseUrl!) {
  await applyBaselineSql(database);
  const resolved = await runPrisma(
    ['migrate', 'resolve', '--applied', publishedMigrations.baseline.name],
    database,
  );
  assert.equal(resolved.code, 0, resolved.output);
}

test('protects baseline-only upgrades, rolls preflight failures back, and supports restricted roles', async () => {
  try {
    await resetSchema();
    await applyBaselineSql();

    const untrackedSchemaBlocked = await runNpm('db:deploy');
    assert.notEqual(untrackedSchemaBlocked.code, 0);
    assert.match(
      untrackedSchemaBlocked.output,
      /tables exist without an adopted migration history/,
    );

    const untrackedSchemaAdopted = await runNpm('db:adopt');
    assert.equal(untrackedSchemaAdopted.code, 0, untrackedSchemaAdopted.output);

    await adminSql`
      UPDATE "_prisma_migrations"
      SET checksum = 'tampered-late-migration'
      WHERE migration_name = '20260729040000_reconcile_constraint_targets'
        AND finished_at IS NOT NULL
        AND rolled_back_at IS NULL
    `;
    const tamperedLateMigrationRejected = await runNpm('db:deploy');
    assert.notEqual(tamperedLateMigrationRejected.code, 0);
    assert.match(
      tamperedLateMigrationRejected.output,
      /20260729040000_reconcile_constraint_targets.*local file.*Refusing modified history/,
    );

    await resetSchema();
    await applyBaselineSql();
    await adminSql.unsafe('DROP INDEX "users_email_key"');

    const alteredSchemaRejected = await runNpm('db:adopt');
    assert.notEqual(alteredSchemaRejected.code, 0);
    assert.match(alteredSchemaRejected.output, /structural fingerprint/);

    const [historyAfterRejectedAdoption] = await adminSql<{ history_table: string | null }[]>`
      SELECT to_regclass('public._prisma_migrations')::TEXT AS history_table
    `;
    assert.equal(historyAfterRejectedAdoption?.history_table, null);

    await resetSchema();
    await applyBaselineSql();
    await adminSql.unsafe('DROP INDEX "users_email_key"');
    await adminSql`
      INSERT INTO users (
        name, email, password_hash, cpf, monthly_income, credit_score
      ) VALUES
        ('Duplicate Email One', 'duplicate@example.com', 'hash', '52998224725', 5000, 700),
        ('Duplicate Email Two', 'duplicate@example.com', 'hash', '39053344705', 5000, 700)
    `;
    await assert.rejects(
      adminSql.unsafe('CREATE UNIQUE INDEX CONCURRENTLY "users_email_key" ON "users"("email")'),
      /could not create unique index|duplicate key/,
    );
    const [invalidUniqueIndex] = await adminSql<
      { indisvalid: boolean; indisready: boolean; indislive: boolean }[]
    >`
      SELECT index_record.indisvalid, index_record.indisready, index_record.indislive
      FROM pg_index AS index_record
      WHERE index_record.indexrelid = 'users_email_key'::REGCLASS
    `;
    assert.equal(invalidUniqueIndex?.indisvalid, false);

    const invalidIndexRejected = await runNpm('db:adopt');
    assert.notEqual(invalidIndexRejected.code, 0);
    assert.match(invalidIndexRejected.output, /structural fingerprint/);

    await resetSchema();
    await applyBaseline();
    await adminSql`
      INSERT INTO users (
        id, name, email, password_hash, cpf, monthly_income, credit_score
      ) VALUES (
        '00000000-0000-4000-8000-000000000010',
        'Invalid Legacy Identity',
        'invalid-identity@example.com',
        'hash',
        'ABC52998224725',
        5000,
        700
      )
    `;

    const unsafeIdentityRejected = await runNpm('db:adopt');
    assert.notEqual(unsafeIdentityRejected.code, 0);
    assert.match(unsafeIdentityRejected.output, /20260729025000_validate_legacy_user_identifiers/);

    const [preservedUnsafeCpf] = await adminSql<{ cpf: string }[]>`
      SELECT cpf
      FROM users
      WHERE id = '00000000-0000-4000-8000-000000000010'
    `;
    assert.equal(preservedUnsafeCpf?.cpf, 'ABC52998224725');

    await resetSchema();
    await applyBaseline();

    const blocked = await runNpm('db:deploy');
    assert.notEqual(blocked.code, 0);
    assert.match(blocked.output, /baseline-only state/);

    const adopted = await runNpm('db:adopt');
    assert.equal(adopted.code, 0, adopted.output);

    const [normalizedCpfColumn] = await adminSql<{ character_maximum_length: number }[]>`
      SELECT character_maximum_length
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'users'
        AND column_name = 'cpf'
    `;
    assert.equal(normalizedCpfColumn?.character_maximum_length, 11);

    await resetSchema();
    await applyBaseline();
    await adminSql`
      INSERT INTO users (
        id, name, email, password_hash, cpf, monthly_income, credit_score, created_at
      ) VALUES (
        '00000000-0000-4000-8000-000000000001',
        'Legacy User',
        'legacy@example.com',
        'hash',
        '52998224725',
        5000,
        700,
        NULL
      )
    `;
    await adminSql`
      INSERT INTO loans (
        id, user_id, amount, interest_rate, installments, installment_value, total_payable
      ) VALUES (
        '00000000-0000-4000-8000-000000000002',
        '00000000-0000-4000-8000-000000000001',
        1000,
        5,
        2,
        525,
        1050
      )
    `;
    await adminSql`
      INSERT INTO loan_installments (
        id, loan_id, installment_number, due_date, amount
      ) VALUES (
        '00000000-0000-4000-8000-000000000003',
        '00000000-0000-4000-8000-000000000002',
        1,
        CURRENT_TIMESTAMP,
        525
      )
    `;
    await adminSql`
      INSERT INTO payments (installment_id, amount)
      VALUES
        ('00000000-0000-4000-8000-000000000003', 525),
        ('00000000-0000-4000-8000-000000000003', 525)
    `;

    const failedAdoption = await runNpm('db:adopt');
    assert.notEqual(failedAdoption.code, 0);
    assert.match(failedAdoption.output, /20260729015000_reconcile_legacy_hardening/);

    const [legacyUser] = await adminSql<{ created_at: Date | null }[]>`
      SELECT created_at
      FROM users
      WHERE id = '00000000-0000-4000-8000-000000000001'
    `;
    assert.equal(legacyUser?.created_at, null);

    const blockedFailedMigration = await runNpm('db:deploy');
    assert.notEqual(blockedFailedMigration.code, 0);
    assert.match(blockedFailedMigration.output, /migrate resolve --rolled-back/);

    await adminSql`
      DELETE FROM payments
      WHERE id = (
        SELECT id
        FROM payments
        ORDER BY id
        LIMIT 1
      )
    `;
    const rolledBack = await runPrisma([
      'migrate',
      'resolve',
      '--rolled-back',
      publishedMigrations.atomicReconciliation.name,
    ]);
    assert.equal(rolledBack.code, 0, rolledBack.output);
    const recovered = await runNpm('db:deploy');
    assert.equal(recovered.code, 0, recovered.output);

    await adminSql`
      INSERT INTO users (
        name, email, password_hash, cpf, monthly_income, credit_score
      ) VALUES (
        'Existing Non Demo Account',
        'existing-account@example.com',
        'existing-password-hash',
        '90000000001',
        5000,
        700
      )
    `;
    const seedRepository = new DemoSeedRepository(adminSql as unknown as DemoSeedSql);
    await assert.rejects(
      () =>
        seedRepository.upsertUser({
          name: 'Cliente Demonstração',
          email: 'cliente@loanflow.demo',
          passwordHash: 'new-demo-hash',
          cpf: '90000000001',
          monthlyIncome: 8500,
          creditScore: 780,
          role: 'user',
        }),
      /Refusing to overwrite/,
    );
    const [preservedExistingAccount] = await adminSql<{ email: string; password_hash: string }[]>`
      SELECT email, password_hash
      FROM users
      WHERE cpf = '90000000001'
    `;
    assert.equal(preservedExistingAccount?.email, 'existing-account@example.com');
    assert.equal(preservedExistingAccount?.password_hash, 'existing-password-hash');

    await adminSql.unsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${restrictedRole}') THEN
          CREATE ROLE "${restrictedRole}" LOGIN PASSWORD '${restrictedPassword}';
        END IF;
      END
      $$;
    `);
    const [database] = await adminSql<{ database_name: string }[]>`
      SELECT current_database() AS database_name
    `;
    assert.ok(database);
    await adminSql.unsafe(
      `GRANT CONNECT, CREATE ON DATABASE "${database.database_name}" TO "${restrictedRole}"`,
    );
    await resetSchema(restrictedRole);

    const restrictedUrl = new URL(databaseUrl!);
    restrictedUrl.username = restrictedRole;
    restrictedUrl.password = restrictedPassword;
    const restrictedDeploy = await runNpm('db:deploy', restrictedUrl.toString());
    assert.equal(restrictedDeploy.code, 0, restrictedDeploy.output);
  } finally {
    const [role] = await adminSql<{ exists: boolean }[]>`
      SELECT EXISTS (
        SELECT 1
        FROM pg_roles
        WHERE rolname = ${restrictedRole}
      ) AS exists
    `;

    if (role?.exists) {
      const [currentUser] = await adminSql<{ current_user: string }[]>`SELECT current_user`;
      assert.ok(currentUser);
      await adminSql.unsafe(
        `REASSIGN OWNED BY "${restrictedRole}" TO "${currentUser.current_user.replaceAll('"', '""')}"`,
      );
      await adminSql.unsafe(`DROP OWNED BY "${restrictedRole}"`);
      await adminSql.unsafe(`DROP ROLE "${restrictedRole}"`);
    }

    await adminSql.end();
  }
});
