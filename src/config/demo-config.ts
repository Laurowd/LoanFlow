export interface DemoSeedConfig {
  userEmail: string;
  userPassword: string;
  adminEmail: string;
  adminPassword: string;
}

type DemoEnvironment = Record<string, string | undefined>;

const requiredVariables = [
  'DEMO_USER_EMAIL',
  'DEMO_USER_PASSWORD',
  'DEMO_ADMIN_EMAIL',
  'DEMO_ADMIN_PASSWORD',
] as const;

export function readDemoSeedConfig(environment: DemoEnvironment = process.env): DemoSeedConfig {
  if (environment.DEMO_MODE !== 'true') {
    throw new Error('Demo seed is disabled. Set DEMO_MODE=true before running npm run db:seed.');
  }

  const missingVariables = requiredVariables.filter((name) => !environment[name]?.trim());

  if (missingVariables.length > 0) {
    throw new Error(`Missing demo seed variables: ${missingVariables.join(', ')}.`);
  }

  const config = {
    userEmail: environment.DEMO_USER_EMAIL!.trim().toLowerCase(),
    userPassword: environment.DEMO_USER_PASSWORD!,
    adminEmail: environment.DEMO_ADMIN_EMAIL!.trim().toLowerCase(),
    adminPassword: environment.DEMO_ADMIN_PASSWORD!,
  };

  if (config.userEmail === config.adminEmail) {
    throw new Error('Demo user and admin e-mails must be different.');
  }

  if (config.userPassword.length < 6 || config.adminPassword.length < 6) {
    throw new Error('Demo passwords must contain at least 6 characters.');
  }

  return config;
}
