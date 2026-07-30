export const publishedMigrations = {
  baseline: {
    name: '20260729000000_baseline',
    checksum: '69589dafdf587ab61068c56443f78e8c658e2022b10aab27aa504d9611862e0b',
  },
  legacyHardening: {
    name: '20260729010000_harden_timestamps_and_indexes',
    checksum: '4f71c675e37d24600c91e08169b0a405a02e706ede67790d140db28150aecdde',
  },
  atomicReconciliation: {
    name: '20260729015000_reconcile_legacy_hardening',
  },
} as const;

export interface MigrationHistoryRecord {
  name: string;
  checksum: string;
  finished: boolean;
  rolledBack: boolean;
}

export interface MigrationDeployState {
  historyExists: boolean;
  existingCoreTables: string[];
  migrations: MigrationHistoryRecord[];
  adoptionRequested: boolean;
}

export interface MigrationDeployPlan {
  migrationsToResolve: string[];
}

export interface LocalMigrationRecord {
  name: string;
  checksum: string;
}

const coreTables = ['users', 'loans', 'loan_installments', 'payments'];

function appliedMigration(state: MigrationDeployState, name: string) {
  return state.migrations.find(
    (migration) => migration.name === name && migration.finished && !migration.rolledBack,
  );
}

function assertPublishedChecksum(
  migration: MigrationHistoryRecord | undefined,
  expected: { name: string; checksum: string },
) {
  if (migration && migration.checksum !== expected.checksum) {
    throw new Error(
      `Migration "${expected.name}" has checksum "${migration.checksum}", but the published ` +
        `checksum is "${expected.checksum}". Refusing to rewrite or hide migration history.`,
    );
  }
}

export function assertAppliedMigrationIntegrity(
  migrations: MigrationHistoryRecord[],
  localMigrations: LocalMigrationRecord[],
) {
  const localByName = new Map<string, LocalMigrationRecord>();

  for (const migration of localMigrations) {
    if (localByName.has(migration.name)) {
      throw new Error(`Local migration directory contains the duplicate name "${migration.name}".`);
    }

    localByName.set(migration.name, migration);
  }

  const appliedNames = new Set<string>();

  for (const migration of migrations) {
    if (!migration.finished || migration.rolledBack) {
      continue;
    }

    if (appliedNames.has(migration.name)) {
      throw new Error(
        `Migration "${migration.name}" is recorded as applied more than once. Refusing ` +
          'deployment until the migration history is investigated.',
      );
    }
    appliedNames.add(migration.name);

    const localMigration = localByName.get(migration.name);
    if (!localMigration) {
      throw new Error(
        `Applied migration "${migration.name}" has no matching local migration file. ` +
          'Refusing to deploy with an unknown or deleted migration.',
      );
    }

    if (migration.checksum !== localMigration.checksum) {
      throw new Error(
        `Applied migration "${migration.name}" has checksum "${migration.checksum}", but ` +
          `the local file has "${localMigration.checksum}". Refusing modified history.`,
      );
    }
  }

  const orderedLocalMigrations = [...localMigrations].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
  let firstMissingMigration: string | null = null;

  for (const migration of orderedLocalMigrations) {
    if (!appliedNames.has(migration.name)) {
      firstMissingMigration ??= migration.name;
      continue;
    }

    if (firstMissingMigration) {
      throw new Error(
        `Applied migration "${migration.name}" skips predecessor "${firstMissingMigration}". ` +
          'Refusing a non-contiguous or out-of-order migration history.',
      );
    }
  }
}

export function planSafeMigrationDeploy(state: MigrationDeployState): MigrationDeployPlan {
  const failedMigration = state.migrations.find(
    (migration) => !migration.finished && !migration.rolledBack,
  );

  if (failedMigration) {
    throw new Error(
      `Migration "${failedMigration.name}" is recorded as failed. Verify that its transaction ` +
        `rolled back, correct the reported data, then run "npm exec prisma -- migrate resolve ` +
        `--rolled-back ${failedMigration.name}" before retrying.`,
    );
  }

  const unknownCoreTables = state.existingCoreTables.filter((table) => !coreTables.includes(table));
  const hasAllCoreTables = coreTables.every((table) => state.existingCoreTables.includes(table));
  const hasAnyCoreTable = state.existingCoreTables.length > 0;

  if (unknownCoreTables.length > 0 || (hasAnyCoreTable && !hasAllCoreTables)) {
    throw new Error(
      `The database contains a partial or ambiguous LoanFlow schema (${state.existingCoreTables.join(
        ', ',
      )}). Refusing automatic migration adoption; compare the schema and restore a backup first.`,
    );
  }

  const baseline = appliedMigration(state, publishedMigrations.baseline.name);
  const legacyHardening = appliedMigration(state, publishedMigrations.legacyHardening.name);
  const reconciliation = appliedMigration(state, publishedMigrations.atomicReconciliation.name);
  const appliedMigrations = state.migrations.filter(
    (migration) => migration.finished && !migration.rolledBack,
  );

  assertPublishedChecksum(baseline, publishedMigrations.baseline);
  assertPublishedChecksum(legacyHardening, publishedMigrations.legacyHardening);

  if (!baseline && !legacyHardening && appliedMigrations.length > 0) {
    throw new Error(
      'The database has an existing applied migration history that does not contain the ' +
        'LoanFlow baseline. Refusing to mix or adopt unrelated migration histories.',
    );
  }

  if ((baseline || legacyHardening || reconciliation) && !hasAllCoreTables) {
    throw new Error(
      'LoanFlow migration history exists, but one or more core tables are missing. Refusing ' +
        'deployment until the schema is restored from a verified backup.',
    );
  }

  if (reconciliation && (!baseline || !legacyHardening)) {
    throw new Error(
      'Migration history is inconsistent: atomic reconciliation is applied without both ' +
        'published predecessor migrations.',
    );
  }

  if (!state.historyExists || (!baseline && !legacyHardening)) {
    if (!hasAnyCoreTable) {
      return { migrationsToResolve: [] };
    }

    if (!state.adoptionRequested) {
      throw new Error(
        'LoanFlow tables exist without an adopted migration history. Run "npm run db:adopt" ' +
          'only after taking a backup and confirming that this is an unmodified legacy schema.',
      );
    }

    return {
      migrationsToResolve: [
        publishedMigrations.baseline.name,
        publishedMigrations.legacyHardening.name,
      ],
    };
  }

  if (!baseline && legacyHardening) {
    throw new Error('Migration history is inconsistent: legacy hardening exists without baseline.');
  }

  if (baseline && !legacyHardening) {
    if (!state.adoptionRequested) {
      throw new Error(
        'The database is in the baseline-only state. The published hardening migration is not ' +
          'transactional, so automatic deploy was blocked. Take a backup, then run ' +
          '"npm run db:adopt" to resolve it deliberately and apply the atomic reconciliation.',
      );
    }

    return {
      migrationsToResolve: [publishedMigrations.legacyHardening.name],
    };
  }

  return { migrationsToResolve: [] };
}
