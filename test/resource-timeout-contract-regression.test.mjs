import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

// The global logger level is resolved once at server.js import time; force a
// level that always emits warn records regardless of the ambient environment.
process.env.QWEN_DAP_LOG_LEVEL = 'debug';

const {createServer} = await import('../src/server.js');
const {DapSessionRegistry} = await import('../src/dap/session-registry.js');
const {GuardedDapSession} = await import('../src/dap/guarded-session.js');
const {DapSession} = await import('../src/dap/session.js');
const {DapError} = await import('../src/dap/errors.js');

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));

function withFailingTeardown(session) {
  session.disconnect = async () => {
    throw new Error('teardown boom');
  };
  return session;
}

test('closeAll reports per-session teardown results and keeps failed sessions registered', async () => {
  const registry = new DapSessionRegistry();
  const {sessionId: extraId} = registry.create('extra');
  withFailingTeardown(registry.get(extraId));
  const results = await registry.closeAll(false);
  assert.equal(results.length, 2);
  const defaultResult = results.find((result) => result.sessionId === 'default');
  const extraResult = results.find((result) => result.sessionId === extraId);
  assert.equal(defaultResult.ok, true);
  assert.equal(extraResult.ok, false);
  assert.match(extraResult.error.message, /teardown boom/);
  assert.equal(registry.has('default'), true);
  assert.equal(registry.has(extraId), true,
    'a failed teardown must keep the session visible instead of dropping it silently');
});

test('server.close surfaces failed session teardown as a warning', async () => {
  const server = createServer({
    registryOptions: {
      sessionFactory: () => withFailingTeardown(new GuardedDapSession()),
    },
  });
  const lines = [];
  const originalWrite = process.stderr.write;
  process.stderr.write = (chunk, encodingOrCallback, callback) => {
    lines.push(String(chunk));
    const callbackFn = typeof encodingOrCallback === 'function' ? encodingOrCallback : callback;
    if (typeof callbackFn === 'function')
      callbackFn();
    return true;
  };
  try {
    await server.close();
  }
  finally {
    process.stderr.write = originalWrite;
  }
  const records = lines.flatMap((line) => {
    try {
      return [JSON.parse(line)];
    }
    catch {
      return [];
    }
  });
  // The logger redacts any field whose key contains "session", so match the
  // teardown error text instead of the sessionId field.
  const warning = records.find((record) => record.level === 'warn'
    && /teardown boom/.test(String(record.fields?.error ?? '')));
  assert.ok(warning, 'a failed closeAll teardown must be logged instead of swallowed');
  assert.match(warning.message, /teardown failed/i);
});

test('session start rejects requestTimeoutMs outside the shared 1000..120000 contract', async () => {
  for (const invalid of [999, 120_001, 0, -5, Number.NaN, 1.5, Number.POSITIVE_INFINITY]) {
    const session = new DapSession();
    await assert.rejects(
      session.start({command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: invalid}),
      (error) => error instanceof DapError
        && /requestTimeoutMs must be a safe integer between 1000 and 120000/.test(error.message),
      `requestTimeoutMs=${String(invalid)} must be rejected`,
    );
    assert.equal(session.connection.isRunning, false,
      'validation must run before the adapter spawn');
  }
});

test('session start accepts the timeout contract boundaries and keeps the documented default', async () => {
  for (const valid of [1000, 120_000]) {
    const session = new DapSession();
    try {
      await session.start({command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: valid});
      assert.equal(session.requestTimeoutMs, valid);
    }
    finally {
      await session.reset();
    }
  }
  const defaulted = new DapSession();
  try {
    await defaulted.start({command: process.execPath, args: [adapter], adapterId: 'lldb'});
    assert.equal(defaulted.requestTimeoutMs, 15_000);
  }
  finally {
    await defaulted.reset();
  }
});
