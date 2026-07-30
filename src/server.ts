import { buildApp } from './app.js';
import { readJwtSecret } from './config/security-config.js';

const port = Number(process.env.PORT ?? 3333);
readJwtSecret();
const server = buildApp();

try {
  await server.listen({ port, host: '0.0.0.0' });
} catch (error) {
  server.log.error(error);
  process.exitCode = 1;
}
