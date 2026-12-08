import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerRuntimeV2Tools } from '../src/tools/runtime-v2.js';
import { DapSession } from '../src/dap/session.js';
import { DapConnection } from '../src/dap/connection.js';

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
      get recentEvents() { return events; },
      get latestTerminalEvent() {
        const terminal = [...events].reverse().find((record) => record.event === 'exited' || record.event === 'terminated');
        if (!terminal) return undefined;
        const exitCode = terminal.body?.exitCode;
        return { seq: terminal.seq, event: terminal.event, ...(typeof exitCode === 'number' ? { exitCode } : {}) };
      }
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

test('N-5: a sticky terminal tracker survives the 200-event history cap', async () => {
  // Mirror the real connection: recentEvents is capped at 200 entries, while
  // the sticky tracker keeps the terminal event even after an output flood.
  const events = Array.from({ length: 200 }, (_, index) => ({
    seq: index + 1,
    receivedAt: '2026-12-05T00:00:00.000Z',
    event: 'output'
  }));
  let nextSeq = 201;
  const session = {
    requestTimeoutMs: 50,
    connection: {
      get recentEvents() { return events.slice(-200); },
      get latestTerminalEvent() {
        const terminal = [...events].reverse().find((record) => record.event === 'exited' || record.event === 'terminated');
        if (!terminal) return undefined;
        const exitCode = terminal.body?.exitCode;
        return { seq: terminal.seq, event: terminal.event, ...(typeof exitCode === 'number' ? { exitCode } : {}) };
      }
    },
    async runExclusiveLifecycle(name, fn) { return fn(); },
    isPostmortem: () => false,
    async threads() { return [{ id: 1, name: 'main' }]; },
    async stackTrace() { return stackFrame(); },
    async scopes() { return []; },
    async variables() { return []; },
    async continueExecution() {
      // Flood 250 events; 'exited' is the 10th, so the capped history drops it.
      for (let index = 0; index < 250; index += 1) {
        if (index === 9) {
          events.push({ seq: nextSeq++, receivedAt: '2026-12-05T00:00:00.100Z', event: 'exited', body: { exitCode: 0 } });
        }
        else {
          events.push({ seq: nextSeq++, receivedAt: '2026-12-05T00:00:00.100Z', event: 'output' });
        }
      }
      return { response: {} };
    },
    async pause() { throw new Error('target exited during the flood'); },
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
  const result = await timelineTool(session).handler(TIMELINE_ARGS);
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.stopReason, 'target-exited',
    'the capped history dropped the exited event, but the sticky tracker still reports it');
  assert.equal(result.structuredContent.pauseFailure, undefined);
});

test('N-5: timeline resume/pause waits are clamped to the aggregate deadline', async () => {
  const timeouts = [];
  const session = mockTimelineSession({});
  session.requestTimeoutMs = 50;
  const baseContinue = session.continueExecution;
  session.continueExecution = async (threadId, waitForStop, timeoutMs) => {
    timeouts.push(timeoutMs);
    return baseContinue(threadId, waitForStop, timeoutMs);
  };
  const basePause = session.pause;
  session.pause = async (threadId, waitForStop, timeoutMs) => {
    timeouts.push(timeoutMs);
    return basePause(threadId, waitForStop, timeoutMs);
  };
  const result = await timelineTool(session).handler({ samples: 4, intervalMs: 25, maxThreads: 1, stackLevels: 1, maxVariables: 1 });
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.stopReason, 'sample-budget');
  assert.ok(timeouts.length >= 3, 'three resume/pause cycles ran for four samples');
  // resumeBudget = max(5000, 4 × 25) = 5000; the aggregate bound (4 × 10125 ms)
  // must keep every effective wait inside its per-cycle budget.
  assert.ok(timeouts.every((timeout) => timeout > 0 && timeout <= 5000),
    `each wait respects the per-cycle budget, got ${timeouts.join(', ')}`);
});

test('DapConnection keeps a sticky terminal event past the 200-event cap (N-5)', { timeout: 15000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'qwen-dap-sticky-'));
  try {
    const adapterPath = join(dir, 'sticky-adapter.mjs');
    writeFileSync(adapterPath, [
      'let input = Buffer.alloc(0);',
      'let replySeq = 0;',
      'const send = (message) => {',
      "  const payload = Buffer.from(JSON.stringify(message), 'utf8');",
      "  process.stdout.write(Buffer.concat([Buffer.from('Content-Length: ' + payload.length + '\\r\\n\\r\\n'), payload]));",
      '};',
      'const response = (request, body = {}) => send({ seq: ++replySeq, type: "response", request_seq: request.seq, success: true, command: request.command, body });',
      'function finishLaunch(request) {',
      '  response(request);',
      '  // Flood 250 events; "exited" is the 10th, so the 200-entry cap trims it away.',
      '  for (let index = 0; index < 250; index += 1) {',
      '    if (index === 9) {',
      '      send({ seq: ++replySeq, type: "event", event: "exited", body: { exitCode: 3 } });',
      '    } else {',
      '      send({ seq: ++replySeq, type: "event", event: "output", body: { output: "flood" } });',
      '    }',
      '  }',
      '}',
      'process.stdin.on("data", (chunk) => {',
      '  input = Buffer.concat([input, chunk]);',
      '  while (true) {',
      "    const headerEnd = input.indexOf('\\r\\n\\r\\n');",
      '    if (headerEnd === -1) return;',
      '    const header = input.subarray(0, headerEnd).toString("ascii");',
      '    const match = /Content-Length: (\\d+)/.exec(header);',
      '    if (!match) return;',
      '    const start = headerEnd + 4;',
      '    if (input.length < start + Number(match[1])) return;',
      '    const message = JSON.parse(input.subarray(start, start + Number(match[1])).toString("utf8"));',
      '    input = input.subarray(start + Number(match[1]));',
      '    if (message.type === "request") {',
      '      if (message.command === "initialize") response(message, {});',
      '      else if (message.command === "launch") finishLaunch(message);',
      '      else response(message);',
      '    }',
      '  }',
      '});',
      ''
    ].join('\n'));
    const connection = new DapConnection({ requestPolicy: () => ({ allow: true }) });
    try {
      await connection.start({ command: process.execPath, args: [adapterPath] });
      await connection.sendRequest('launch', {}, 5000);
      // Wait until the full 250-event flood is processed (event seq 1..250);
      // resolving on the first output event would race the cap trimming.
      const floodDeadline = Date.now() + 5000;
      while (connection.nextEventSeq <= 250 && Date.now() < floodDeadline) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      assert.ok(connection.nextEventSeq > 250, 'the full flood was processed');
      assert.equal(connection.latestTerminalEvent?.event, 'exited');
      assert.equal(connection.latestTerminalEvent?.exitCode, 3);
      assert.ok(!connection.recentEvents.some((record) => record.event === 'exited'),
        'the capped history dropped the terminal event, the tracker kept it');
    }
    finally {
      await connection.stop();
      rmSync(dir, { recursive: true, force: true });
    }
  }
  finally {
    rmSync(dir, { recursive: true, force: true });
  }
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