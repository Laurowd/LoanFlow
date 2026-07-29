import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import test from 'node:test';
import { assertTcpPortAvailable } from './check-e2e-port.js';

test('accepts an available local TCP port', async () => {
  const probe = createServer();

  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject);
    probe.listen({ host: '127.0.0.1', port: 0 }, () => resolve());
  });

  const address = probe.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;

  await new Promise<void>((resolve, reject) => {
    probe.close((error) => (error ? reject(error) : resolve()));
  });

  await assert.doesNotReject(assertTcpPortAvailable('127.0.0.1', port));
});

test('rejects a port that is already occupied', async () => {
  const occupied = createServer();

  await new Promise<void>((resolve, reject) => {
    occupied.once('error', reject);
    occupied.listen({ host: '127.0.0.1', port: 0 }, () => resolve());
  });

  try {
    const address = occupied.address();
    assert.ok(address && typeof address === 'object');

    await assert.rejects(
      assertTcpPortAvailable('127.0.0.1', address.port),
      /is already in use/,
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      occupied.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
