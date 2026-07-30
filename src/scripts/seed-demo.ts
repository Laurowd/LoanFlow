import { readDemoSeedConfig } from '../config/demo-config.js';
import { assertDemoSeedAllowed } from '../config/demo-seed-target.js';
import { sql } from '../database/db.js';
import { DemoSeedRepository, type DemoSeedSql } from '../repositories/demo-seed-repository.js';
import { DemoSeedService } from '../services/demo-seed-service.js';

async function seedDemo() {
  const config = readDemoSeedConfig();
  assertDemoSeedAllowed(process.env.DATABASE_URL, process.env.ALLOW_DEMO_SEED, config);
  const result = await sql.begin(async (transaction) => {
    const repository = new DemoSeedRepository(transaction as unknown as DemoSeedSql);
    return await new DemoSeedService(repository).seed(config);
  });

  console.log('LoanFlow demo data provisioned successfully.');
  console.log(`Client account: ${result.user.email}`);
  console.log(`Admin account: ${result.admin.email}`);
  console.log(`Sample data: ${result.loans} loans and ${result.installments} installments.`);
}

seedDemo()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown demo seed error.';
    console.error(`Failed to seed LoanFlow demo data: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end();
  });
