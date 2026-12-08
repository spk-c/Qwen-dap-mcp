import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerAgentDiagnosticTools } from '../src/tools/agent-diagnostics.js';

function snapshotFixture(overrides = {}) {
  return {
    stack: [],
    frame: { name: 'handleFailure', line: 12, source: { path: '/build/main.cpp' } },
    stopped: { reason: 'exception', description: 'SIGSEGV' },
    exception: { exceptionId: 'SIGSEGV' },
    locals: [],
    registers: [],
    modules: [],
    symbolHealth: { status: 'good', summary: 'fixture symbols', stack: [], modules: [], limitations: [], nextActions: [] },
    ...overrides,
  };
}

function mockSession(overrides = {}) {
  const session = {
    resetCalls: 0,
    startCalls: 0,
    postmortem: false,
    async runExclusiveLifecycle(_name, fn) { return fn(); },
    isPostmortem: () => session.postmortem,
    markPostmortem() { session.postmortem = true; },
    snapshot: () => ({
      adapterRunning: true,
      adapterId: 'codelldb',
      postmortem: session.postmortem,
      recentEvents: [],
      recentAdapterStderr: [],
    }),
    async start() { session.startCalls++; return { capabilities: {} }; },
    async attach() { return { attached: true }; },
    async runtimeSnapshot() { return snapshotFixture(); },
    async reset() { session.resetCalls++; session.postmortem = false; },
    async scopes() { return []; },
    async variables() { return []; },
    async disassemble() { return { instructions: [] }; },
    ...overrides,
  };
  return session;
}

function crashTool(session) {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  registerAgentDiagnosticTools(server, session);
  const tool = tools.get('debug_this_crash');
  assert.ok(tool, 'debug_this_crash must be registered');
  return tool;
}

function withDumpFile(run) {
  const root = mkdtempSync(join(tmpdir(), 'qwen-crash-dump-'));
  const dumpPath = join(root, 'crash.dmp');
  writeFileSync(dumpPath, 'fixture dump');
  return run(dumpPath).finally(() => rmSync(root, { recursive: true, force: true }));
}

test('F-9: a failed diagnosis after a successful dump open resets the owned session', async () => {
  const session = mockSession();
  const tool = crashTool(session);
  await withDumpFile(async (dumpPath) => {
    const result = await tool.handler({ mode: 'dump', dumpPath, adapterPath: process.execPath });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Cannot select a project frame from an empty stack/);
    assert.equal(session.resetCalls, 1, 'the owned postmortem adapter must not survive a diagnosis failure');
    assert.equal(session.postmortem, false, 'the session must return to a clean state');
  });
});

test('F-9: a dump open failure after the adapter started resets exactly once', async () => {
  const session = mockSession({
    async attach() { throw new Error('attach rejected while opening the dump'); },
  });
  const tool = crashTool(session);
  await withDumpFile(async (dumpPath) => {
    const result = await tool.handler({ mode: 'dump', dumpPath, adapterPath: process.execPath });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /attach rejected while opening the dump/);
    assert.equal(session.resetCalls, 1, 'openDump resets its started adapter once; the wrapper must not reset twice');
  });
});

test('F-9: a validation failure before the adapter starts leaves the session untouched', async () => {
  const session = mockSession();
  const tool = crashTool(session);
  const result = await tool.handler({ mode: 'dump', adapterPath: process.execPath });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /requires dumpPath/);
  assert.equal(session.resetCalls, 0, 'no adapter was owned, so no reset may happen');
  assert.equal(session.startCalls, 0);
});

test('F-9: a failing cleanup does not mask the original diagnosis error', async () => {
  const session = mockSession({
    async reset() { session.resetCalls++; throw new Error('cleanup exploded'); },
  });
  const tool = crashTool(session);
  await withDumpFile(async (dumpPath) => {
    const result = await tool.handler({ mode: 'dump', dumpPath, adapterPath: process.execPath });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Cannot select a project frame from an empty stack/);
    assert.equal(session.resetCalls, 1);
  });
});

test('F-9: repeated dump failures reset at most once per call and never double-disconnect', async () => {
  const session = mockSession();
  const tool = crashTool(session);
  await withDumpFile(async (dumpPath) => {
    const first = await tool.handler({ mode: 'dump', dumpPath, adapterPath: process.execPath });
    const second = await tool.handler({ mode: 'dump', dumpPath, adapterPath: process.execPath });
    assert.equal(first.isError, true);
    assert.equal(second.isError, true);
    assert.equal(session.resetCalls, 2, 'exactly one reset per failed call');
  });
});
