import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { runToStop } from '../src/tools/run-to-stop.js';

function mockSession(overrides = {}) {
  const session = {
    connection: new EventEmitter(),
    async runExclusiveLifecycle(_name, fn) { return fn(); },
    isPostmortem: () => false,
    snapshot: () => ({ adapterRunning: true }),
    async runtimeSnapshot() { return { stack: [], stopped: { reason: 'exception' } }; },
    async launch() { return { launched: true }; },
    async attach() { return { attached: true }; },
    ...overrides
  };
  return session;
}

test('a launch slower than the outcome timeout is not reported as a missing stop event', async () => {
  const session = mockSession({
    async launch() {
      await delay(80);
      session.connection.emit('event', { event: 'stopped', body: { threadId: 1 } });
      return { launched: true };
    }
  });
  const result = await runToStop(session, { request: 'launch', configuration: {}, timeoutMs: 20 });
  assert.equal(result.outcome.event, 'stopped');
  assert.deepEqual(result.requestResult, { launched: true });
});

test('a launch failure keeps its specific error instead of a stale outcome timeout', async () => {
  const session = mockSession({
    async launch() {
      await delay(60);
      throw new Error('launch rejected by adapter');
    }
  });
  await assert.rejects(
    () => runToStop(session, { request: 'launch', configuration: {}, timeoutMs: 20 }),
    /launch rejected by adapter/);
});

test('a silent target still times out once the launch succeeded', async () => {
  const session = mockSession();
  await assert.rejects(
    () => runToStop(session, { request: 'launch', configuration: {}, timeoutMs: 30 }),
    /Timed out waiting for DAP stopped\/exited\/terminated event/);
});