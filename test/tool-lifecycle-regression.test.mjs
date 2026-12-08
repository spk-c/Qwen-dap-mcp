import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerRuntimeV2Tools } from '../src/tools/runtime-v2.js';
import { registerAdvancedRuntimeTools } from '../src/tools/advanced-runtime.js';
import { registerDumpTools } from '../src/tools/register-dump-tools.js';

function snapshot(overrides = {}) {
  return {
    stack: [{ name: 'handleFailure', line: 12, source: { path: '/build/main.cpp' }, instructionPointerReference: '0x1010' }],
    frame: { name: 'handleFailure', line: 12, source: { path: '/build/main.cpp' } },
    stopped: { reason: 'exception', description: 'SIGSEGV' },
    exception: { exceptionId: 'SIGSEGV' },
    locals: [],
    registers: [],
    modules: [{ id: 1, name: 'app', addressRange: '0x1000 - 0x2000' }],
    symbolHealth: { status: 'good', summary: 'fixture symbols', stack: [], modules: [], limitations: [], nextActions: [] },
    ...overrides
  };
}

function mockSession(snapshotOverrides = {}) {
  const session = {
    connection: {},
    lifecycles: [],
    resetCalls: 0,
    stepBackCalls: 0,
    reverseContinueCalls: 0,
    postmortem: false,
    async runExclusiveLifecycle(name, fn) {
      session.lifecycles.push(name);
      return fn();
    },
    isPostmortem: () => session.postmortem,
    markPostmortem() { session.postmortem = true; },
    snapshot: () => ({
      adapterRunning: true,
      adapterId: 'codelldb',
      postmortem: session.postmortem,
      recentEvents: [],
      recentAdapterStderr: [],
      ...snapshotOverrides
    }),
    async start() { return { capabilities: {} }; },
    async attach() { return { attached: true }; },
    async runtimeSnapshot() { return snapshot(); },
    async reset() { session.resetCalls++; session.postmortem = false; },
    async disconnect() { return { disconnected: true }; },
    async stepBack() { session.stepBackCalls++; return { reverse: true }; },
    async reverseContinue() { session.reverseContinueCalls++; return { reverse: true }; }
  };
  return session;
}

function registerAll(session) {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  registerRuntimeV2Tools(server, session);
  registerAdvancedRuntimeTools(server, session);
  registerDumpTools(server, session);
  return tools;
}

test('debug_reverse_execution keeps its reverse step inside the shared lifecycle guard', async () => {
  const session = mockSession();
  const tool = registerAll(session).get('debug_reverse_execution');
  const result = await tool.handler({ action: 'stepBack', threadId: 1, waitForStop: true, timeoutMs: 1000 });
  assert.deepEqual(session.lifecycles, ['reverse execution']);
  assert.equal(session.stepBackCalls, 1);
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.action, 'stepBack');
});

test('debug_time_travel wraps every action in the shared lifecycle guard', async () => {
  const session = mockSession();
  const tool = registerAll(session).get('debug_time_travel');
  const result = await tool.handler({ action: 'replay-status' });
  assert.deepEqual(session.lifecycles, ['time travel']);
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.action, 'replay-status');
});

test('debug_dump_batch declares its session mutation and resets the session after each dump', async () => {
  const session = mockSession();
  const tools = registerAll(session);
  const dumpBatch = tools.get('debug_dump_batch');
  assert.deepEqual(dumpBatch.meta.annotations, {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false
  });
  assert.deepEqual(tools.get('debug_open_dump').meta.annotations, {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false
  }, 'opening a dump starts/resets the shared adapter session, so it is not read-only');
  const root = mkdtempSync(join(tmpdir(), 'qwen-dump-batch-'));
  try {
    writeFileSync(join(root, 'crash.dmp'), 'fixture dump');
    const result = await dumpBatch.handler({ directory: root, adapter: 'codelldb', adapterPath: process.execPath });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.analyzed, 1);
    assert.equal(result.structuredContent.failed, 0);
    assert.deepEqual(result.structuredContent.selected, ['crash.dmp']);
    assert.equal(session.resetCalls, 1, 'the successful dump run resets the shared session, so the tool is not read-only');
  }
  finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('debug_open_dump reports the replaced session instead of resetting silently', async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-dump-open-'));
  const dump = join(root, 'crash.dmp');
  writeFileSync(dump, 'fixture dump');
  try {
    const session = mockSession();
    const tools = new Map();
    const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
    registerDumpTools(server, session);
    const result = await tools.get('debug_open_dump').handler({ dumpPath: dump, adapterPath: process.execPath });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.replacedSession.adapterId, 'codelldb');
    assert.equal(result.structuredContent.replacedSession.adapterRunning, true);
    assert.equal(result.structuredContent.replacedSession.wasPostmortem, false);
    assert.match(result.structuredContent.replacedSession.note, /replaced/i);
  }
  finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('debug_open_dump omits replacedSession when no previous session ran', async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-dump-open-idle-'));
  const dump = join(root, 'crash.dmp');
  writeFileSync(dump, 'fixture dump');
  try {
    const session = mockSession({ adapterRunning: false, adapterId: undefined, initialized: false });
    const tools = new Map();
    const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
    registerDumpTools(server, session);
    const result = await tools.get('debug_open_dump').handler({ dumpPath: dump, adapterPath: process.execPath });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.replacedSession, undefined);
  }
  finally {
    rmSync(root, { recursive: true, force: true });
  }
});