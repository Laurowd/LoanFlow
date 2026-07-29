import { spawn } from 'node:child_process';
import { assertDatabaseResetAllowed } from '../config/database-reset.js';

function resetDatabase() {
  assertDatabaseResetAllowed(
    process.env.DATABASE_URL,
    process.env.ALLOW_DATABASE_RESET,
  );

  const executable = process.platform === 'win32' ? 'prisma.cmd' : 'prisma';
  const child = spawn(executable, ['migrate', 'reset', '--force'], {
    env: process.env,
    stdio: 'inherit',
  });

  child.once('error', (error) => {
    console.error(`Failed to start Prisma Migrate: ${error.message}`);
    process.exitCode = 1;
  });

  child.once('exit', (code, signal) => {
    if (signal) {
      console.error(`Prisma Migrate was interrupted by signal ${signal}.`);
      process.exitCode = 1;
      return;
    }

    process.exitCode = code ?? 1;
  });
}

try {
  resetDatabase();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : 'Unknown database reset error.';
  console.error(`Refusing to reset database: ${message}`);
  process.exitCode = 1;
}
