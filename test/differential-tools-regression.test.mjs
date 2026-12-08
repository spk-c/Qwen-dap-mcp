import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DapSessionRegistry } from '../src/dap/session-registry.js';
import { currentDapOperationContext } from '../src/dap/operation-context.js';
import { DapError } from '../src/dap/errors.js';
import { registerDifferentialTools } from '../src/tools/register-differential-tools.js';

const snapshotDefaults = {
  stackLevels: 20,
  maxVariablesPerScope: 100,
  includeDisassembly: false,
  disassembleBefore: 8,
  disassembleAfter: 12,
  includeModules: true,
  moduleCount: 100,
  includeExceptionInfo: true
};

function identicalSnapshot() {
  return {
    stack: [{ name: 'handleFailure', line: 12, source: { path: '/build/main.cpp' }, instructionPointerReference: '0x1010' }],
    frame: { name: 'handleFailure', line: 12, source: { path: '/build/main.cpp' } },
    stopped: { reason: 'exception', description: 'SIGSEGV' },
    exception: { exceptionId: 'SIGSEGV' },
    locals: [],
    registers: [],
    modules: [{ id: 1, name: 'app', addressRange: '0x1000 - 0x2000' }],
    symbolHealth: { status: 'good', summary: 'fixture symbols', stack: [], modules: [], limitations: [], nextActions: [] }
  };
}

function registryWith(mocks) {
  const queue = [...mocks];
  return new DapSessionRegistry({ maxSessions: 8, sessionFactory: () => queue.shift() });
}

function compareTool(registry) {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  registerDifferentialTools(server, registry);
  return tools.get('debug_compare_runs');
}

test('F-44: debug_compare_runs cancels the pending branch when one snapshot fails', async () => {
  let baselineCancelled = false;
  const baseline = {
    async runtimeSnapshot() {
      const operation = currentDapOperationContext();
      assert.ok(operation, 'the snapshot runs inside the differential operation context');
      return new Promise((resolve, reject) => {
        const onAbort = () => {
          baselineCancelled = true;
          reject(new DapError('baseline snapshot cancelled'));
        };
        if (operation.signal.aborted) {
          onAbort();
          return;
        }
        operation.signal.addEventListener('abort', onAbort, { once: true });
      });
    },
    snapshot() { return { adapterRunning: true }; }
  };
  const candidate = {
    async runtimeSnapshot() { throw new DapError('candidate exploded'); },
    snapshot() { return { adapterRunning: true }; }
  };
  const registry = registryWith([{ snapshot() { return {}; } }, baseline, candidate]);
  registry.create('baseline');
  registry.create('candidate');
  const result = await compareTool(registry).handler({
    baselineSessionId: 'baseline',
    candidateSessionId: 'candidate',
    timeoutMs: 5000,
    snapshot: snapshotDefaults
  });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /candidate exploded/);
  assert.equal(baselineCancelled, true, 'the pending baseline snapshot must be cancelled, not left running');
  assert.equal(registry.activeRequests('baseline'), 0);
  assert.equal(registry.activeRequests('candidate'), 0);
});

test('F-44: debug_compare_runs compares both snapshots when neither fails', async () => {
  const session = () => ({
    async runtimeSnapshot() { return identicalSnapshot(); },
    snapshot() { return { adapterRunning: true }; }
  });
  const registry = registryWith([session(), session(), session()]);
  registry.create('baseline');
  registry.create('candidate');
  const result = await compareTool(registry).handler({
    baselineSessionId: 'baseline',
    candidateSessionId: 'candidate',
    timeoutMs: 5000,
    snapshot: snapshotDefaults
  });
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.baseline.sessionId, 'baseline');
  assert.equal(result.structuredContent.candidate.sessionId, 'candidate');
  assert.equal(result.structuredContent.diff.summary.meaningfulDifferences, 0);
});
