import { buildApp } from './app.js';

const port = Number(process.env.PORT ?? 3333);
const server = buildApp();

try {
  await server.listen({ port, host: '0.0.0.0' });
} catch (error) {
  server.log.error(error);
  process.exitCode = 1;
}
