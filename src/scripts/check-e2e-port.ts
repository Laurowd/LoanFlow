import { createServer } from 'node:net';
import { pathToFileURL } from 'node:url';

export async function assertTcpPortAvailable(host: string, port: number) {
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid TCP port: ${port}.`);
  }

  await new Promise<void>((resolve, reject) => {
    const server = createServer();

    server.unref();
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        reject(
          new Error(
            `Port ${host}:${port} is already in use. Stop the existing server before running E2E tests.`,
          ),
        );
        return;
      }

      reject(error);
    });

    server.listen({ host, port, exclusive: true }, () => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  });
}

async function main() {
  const host = process.argv[2] ?? '127.0.0.1';
  const port = Number(process.argv[3] ?? 5173);

  await assertTcpPortAvailable(host, port);
}

const isMainModule =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unable to validate the E2E port.';
    console.error(message);
    process.exitCode = 1;
  });
}
