import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { registerRuntimeV2Tools } from '../src/tools/runtime-v2.js';
import { DapSession } from '../src/dap/session.js';

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));

const TIMELINE_ARGS = { samples: 2, intervalMs: 25, maxThreads: 1, stackLevels: 1, maxVariables: 1 };

function stackFrame() {
  return [{ id: 1, name: 'main', line: 12, source: { path: '/build/main.cpp' }, instructionPointerReference: '0x1010' }];
}

function mockTimelineSession({ exitAfterResume = false, pauseError } = {}) {
  const events = Array.from({ length: 200 }, (_, index) => ({
    seq: index + 1,
    receivedAt: '2026-12-05T00:00:00.000Z',
    event: 'output'
  }));
  let nextSeq = 201;
  const session = {
    connection: {
      get recentEvents() { return events; }
    },
    async runExclusiveLifecycle(name, fn) { return fn(); },
    isPostmortem: () => false,
    async threads() { return [{ id: 1, name: 'main' }]; },
    async stackTrace() { return stackFrame(); },
    async scopes() { return []; },
    async variables() { return []; },
    async continueExecution() {
      if (exitAfterResume) {
        events.push({ seq: nextSeq++, receivedAt: '2026-12-05T00:00:00.100Z', event: 'exited', body: { exitCode: 0 } });
      }
      return { response: {} };
    },
    async pause() {
      if (pauseError) throw new Error(pauseError);
      return { response: {} };
    },
    snapshot() {
      return {
        adapterRunning: true,
        adapterId: 'codelldb',
        postmortem: false,
        recentEvents: events.slice(-25),
        recentAdapterStderr: []
      };
    }
  };
  return session;
}

function timelineTool(session) {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  registerRuntimeV2Tools(server, session);
  return tools.get('debug_thread_timeline');
}

test('timeline diff finds terminal events past the 25-entry snapshot cap', async () => {
  const session = mockTimelineSession({ exitAfterResume: true });
  const result = await timelineTool(session).handler(TIMELINE_ARGS);
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.stopReason, 'target-exited');
  assert.equal(result.structuredContent.completeSampleBudget, false);
  assert.ok(result.structuredContent.observations.length >= 1, 'sample evidence survives the terminal event');
});

test('timeline pause failure becomes a reported stop reason instead of losing the timeline', async () => {
  const session = mockTimelineSession({ pauseError: 'pause timed out' });
  const result = await timelineTool(session).handler(TIMELINE_ARGS);
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.stopReason, 'pause-failed');
  assert.equal(result.structuredContent.pauseFailure, 'pause timed out');
  assert.equal(result.structuredContent.completeSampleBudget, false);
  assert.ok(result.structuredContent.observations.length >= 1, 'collected observations stay valid evidence');
});

test('connection event records carry monotonic seq for history diffs', { timeout: 15000 }, async () => {
  const session = new DapSession();
  try {
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: 5000 });
    await session.launch({ program: 'fake-debuggee' });
    await session.connection.waitForEvent('stopped', 5000, undefined, true);
    const seqs = session.connection.recentEvents.map((record) => record.seq);
    assert.ok(seqs.length >= 2, 'launch produces initialized and stopped events');
    for (let index = 1; index < seqs.length; index += 1) {
      assert.ok(seqs[index] > seqs[index - 1], 'event seq stays strictly monotonic');
    }
  }
  finally {
    await session.disconnect(false);
  }
});