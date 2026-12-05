import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { findWriter } from '../src/tools/find-writer.js';

const PRIOR_BREAKPOINTS = [{ dataId: 'previous-watch', accessType: 'write' }];

function mockSession({ continueDelayMs = 0, stopReason = 'data breakpoint', failAfterSnapshot = false } = {}) {
  const connection = new EventEmitter();
  let active = PRIOR_BREAKPOINTS;
  let continueCount = 0;
  let snapshotCount = 0;
  return {
    connection,
    isPostmortem: () => false,
    async runExclusiveLifecycle(_name, fn) { return fn(); },
    snapshot: () => ({ adapterId: 'lldb', capabilities: { supportsDataBreakpoints: true } }),
    async runtimeSnapshot() {
      snapshotCount += 1;
      if (failAfterSnapshot && snapshotCount > 1)
        throw new Error('snapshot exploded');
      return {
        thread: { id: 7, name: 'worker' },
        frame: { id: 3, name: 'mutate', source: { path: '/project/worker.cpp' }, line: 12, instructionPointerReference: '0x1010' },
        locals: [],
        registers: [],
        disassembly: [],
      };
    },
    async dataBreakpointInfo() { return { dataId: 'count-watch', accessTypes: ['write'] }; },
    dataBreakpointConfiguration: () => active,
    async setDataBreakpoints(items) { active = items; return { breakpoints: items.map(() => ({ verified: true })) }; },
    async continueExecution() {
      continueCount += 1;
      if (continueDelayMs > 0)
        await new Promise((resolve) => setTimeout(resolve, continueDelayMs));
      queueMicrotask(() => connection.emit('event', { event: 'stopped', body: { reason: stopReason, threadId: 7 } }));
    },
    async pause() {},
    get tests() { return { continueCount, snapshotCount, active }; },
  };
}

test('an outcome timer that expires during a slow continue is not an unhandled rejection', async () => {
  const session = mockSession({ continueDelayMs: 120 });
  const unhandled = [];
  const onUnhandledRejection = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandledRejection);
  try {
    await assert.rejects(() => findWriter(session, { name: 'count', timeoutMs: 20 }), /Timed out after 20 ms/);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  finally {
    process.off('unhandledRejection', onUnhandledRejection);
  }
  assert.deepEqual(unhandled, []);
  assert.equal(session.tests.continueCount, 1);
  assert.deepEqual(session.tests.active, PRIOR_BREAKPOINTS);
});

test('a confirmed writer stop restores preexisting data breakpoints', async () => {
  const session = mockSession();
  const result = await findWriter(session, { name: 'count', timeoutMs: 5000 });
  assert.equal(result.strategy, 'dap-data-breakpoint');
  assert.equal(result.hitConfirmed, true);
  assert.equal(result.outcome.event, 'stopped');
  assert.equal(result.cleanupWarning, undefined);
  assert.deepEqual(session.tests.active, PRIOR_BREAKPOINTS);
});

test('a failed post-stop snapshot still removes the temporary writer watch', async () => {
  const session = mockSession({ failAfterSnapshot: true });
  await assert.rejects(() => findWriter(session, { name: 'count', timeoutMs: 5000 }), /snapshot exploded/);
  assert.equal(session.tests.snapshotCount, 2);
  assert.deepEqual(session.tests.active, PRIOR_BREAKPOINTS);
});