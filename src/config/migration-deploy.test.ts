import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertAppliedMigrationIntegrity,
  planSafeMigrationDeploy,
  publishedMigrations,
  type MigrationDeployState,
} from './migration-deploy.js';

const coreTables = ['users', 'loans', 'loan_installments', 'payments'];

function state(overrides: Partial<MigrationDeployState> = {}): MigrationDeployState {
  return {
    historyExists: true,
    existingCoreTables: coreTables,
    migrations: [],
    adoptionRequested: false,
    ...overrides,
  };
}

function applied(name: string, checksum = '') {
  return {
    name,
    checksum,
    finished: true,
    rolledBack: false,
  };
}

test('allows a fresh empty database without resolving migration history', () => {
  assert.deepEqual(
    planSafeMigrationDeploy(
      state({
        historyExists: false,
        existingCoreTables: [],
      }),
    ),
    { migrationsToResolve: [] },
  );
});

test('requires explicit adoption for a legacy schema without migration history', () => {
  assert.throws(() => planSafeMigrationDeploy(state({ historyExists: false })), /npm run db:adopt/);

  assert.deepEqual(
    planSafeMigrationDeploy(
      state({
        historyExists: false,
        adoptionRequested: true,
      }),
    ),
    {
      migrationsToResolve: [
        publishedMigrations.baseline.name,
        publishedMigrations.legacyHardening.name,
      ],
    },
  );
});

test('blocks baseline-only deploy and resolves only legacy hardening during adoption', () => {
  const baselineOnly = state({
    migrations: [applied(publishedMigrations.baseline.name, publishedMigrations.baseline.checksum)],
  });

  assert.throws(() => planSafeMigrationDeploy(baselineOnly), /baseline-only state/);
  assert.deepEqual(planSafeMigrationDeploy({ ...baselineOnly, adoptionRequested: true }), {
    migrationsToResolve: [publishedMigrations.legacyHardening.name],
  });
});

test('preserves published checksums and refuses failed or inconsistent histories', () => {
  assert.throws(
    () =>
      planSafeMigrationDeploy(
        state({
          migrations: [applied(publishedMigrations.baseline.name, 'changed')],
        }),
      ),
    /Refusing to rewrite or hide migration history/,
  );

  assert.throws(
    () =>
      planSafeMigrationDeploy(
        state({
          migrations: [
            {
              name: publishedMigrations.atomicReconciliation.name,
              checksum: 'checksum',
              finished: false,
              rolledBack: false,
            },
          ],
        }),
      ),
    /recorded as failed/,
  );

  assert.throws(
    () =>
      planSafeMigrationDeploy(
        state({
          migrations: [
            applied(publishedMigrations.atomicReconciliation.name),
            applied(publishedMigrations.baseline.name, publishedMigrations.baseline.checksum),
          ],
        }),
      ),
    /history is inconsistent/,
  );
});

test('refuses unrelated histories and missing tables behind applied LoanFlow history', () => {
  assert.throws(
    () =>
      planSafeMigrationDeploy(
        state({
          existingCoreTables: [],
          migrations: [applied('20260729000000_another_application')],
        }),
      ),
    /unrelated migration histories/,
  );

  assert.throws(
    () =>
      planSafeMigrationDeploy(
        state({
          existingCoreTables: [],
          migrations: [
            applied(publishedMigrations.baseline.name, publishedMigrations.baseline.checksum),
          ],
        }),
      ),
    /core tables are missing/,
  );
});

test('allows normal deploy after both published predecessors are applied', () => {
  assert.deepEqual(
    planSafeMigrationDeploy(
      state({
        migrations: [
          applied(publishedMigrations.baseline.name, publishedMigrations.baseline.checksum),
          applied(
            publishedMigrations.legacyHardening.name,
            publishedMigrations.legacyHardening.checksum,
          ),
        ],
      }),
    ),
    { migrationsToResolve: [] },
  );
});

test('validates every applied migration against its local file', () => {
  const localMigrations = [
    { name: '20260729000000_baseline', checksum: 'baseline-checksum' },
    { name: '20260729015000_reconciliation', checksum: 'reconciliation-checksum' },
  ];

  assert.doesNotThrow(() =>
    assertAppliedMigrationIntegrity(
      [
        applied('20260729000000_baseline', 'baseline-checksum'),
        applied('20260729015000_reconciliation', 'reconciliation-checksum'),
      ],
      localMigrations,
    ),
  );

  assert.throws(
    () =>
      assertAppliedMigrationIntegrity(
        [
          applied('20260729000000_baseline', 'baseline-checksum'),
          applied('20260729015000_reconciliation', 'tampered'),
        ],
        localMigrations,
      ),
    /reconciliation.*local file.*Refusing modified history/,
  );
});

test('refuses unknown, deleted, duplicated, or ambiguously applied migrations', () => {
  assert.throws(
    () =>
      assertAppliedMigrationIntegrity(
        [applied('20260729099999_unknown', 'checksum')],
        [{ name: '20260729000000_baseline', checksum: 'checksum' }],
      ),
    /no matching local migration file/,
  );

  assert.throws(
    () =>
      assertAppliedMigrationIntegrity(
        [],
        [
          { name: '20260729000000_baseline', checksum: 'one' },
          { name: '20260729000000_baseline', checksum: 'two' },
        ],
      ),
    /duplicate name/,
  );

  assert.throws(
    () =>
      assertAppliedMigrationIntegrity(
        [
          applied('20260729000000_baseline', 'checksum'),
          applied('20260729000000_baseline', 'checksum'),
        ],
        [{ name: '20260729000000_baseline', checksum: 'checksum' }],
      ),
    /applied more than once/,
  );
});

test('refuses applied migrations that skip any local predecessor', () => {
  const localMigrations = [
    { name: '20260729000000_baseline', checksum: 'baseline' },
    { name: '20260729010000_hardening', checksum: 'hardening' },
    { name: '20260729015000_reconciliation', checksum: 'reconciliation' },
    { name: '20260729020000_safety', checksum: 'safety' },
    { name: '20260729030000_normalization', checksum: 'normalization' },
  ];

  assert.throws(
    () =>
      assertAppliedMigrationIntegrity(
        [
          applied('20260729000000_baseline', 'baseline'),
          applied('20260729020000_safety', 'safety'),
        ],
        localMigrations,
      ),
    /safety.*skips predecessor.*hardening/,
  );

  assert.throws(
    () =>
      assertAppliedMigrationIntegrity(
        [
          applied('20260729000000_baseline', 'baseline'),
          applied('20260729010000_hardening', 'hardening'),
          applied('20260729030000_normalization', 'normalization'),
        ],
        localMigrations,
      ),
    /normalization.*skips predecessor.*reconciliation/,
  );
});
