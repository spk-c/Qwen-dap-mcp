import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { DapSession } from '../src/dap/session.js';

// P2.08 — adapter capabilities and fallbacks, exercised through the real stdio
// transport against deterministic fake fixtures. Real adapters stay separated
// in integration/ + CI workflows.

const fakeAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));
const noConfigDoneAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter-no-configdone.mjs', import.meta.url));
const memoryAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter-memory.mjs', import.meta.url));

async function startedSession(adapterPath) {
  const session = new DapSession();
  await session.start({ command: process.execPath, args: [adapterPath], adapterId: 'lldb', requestTimeoutMs: 5000 });
  await session.launch({ program: 'fake-debuggee' });
  return session;
}

test('every unsupported capability rejects with an actionable DapError instead of a false success', { timeout: 20000 }, async () => {
  const session = await startedSession(fakeAdapter);
  try {
    assert.equal(session.snapshot().capabilities?.supportsConfigurationDoneRequest, true, 'the fixture declares configurationDone support');
    assert.equal(session.snapshot().capabilities?.supportsReadMemoryRequest, false, 'the fixture declares readMemory unsupported');
    await assert.rejects(() => session.readMemory('0x1000', 16), /does not advertise supportsReadMemoryRequest required for readMemory/);
    await assert.rejects(() => session.modules(), /does not advertise supportsModulesRequest required for modules/);
    await assert.rejects(() => session.disassemble('0x1000'), /does not advertise supportsDisassembleRequest required for disassemble/);
    await assert.rejects(() => session.exceptionInfo(1), /does not advertise supportsExceptionInfoRequest required for exceptionInfo/);
    await assert.rejects(() => session.stepBack(1), /does not advertise supportsStepBack required for stepBack/);
    await assert.rejects(() => session.reverseContinue(1), /does not advertise supportsStepBack required for reverseContinue/);
    await assert.rejects(() => session.dataBreakpointInfo('counter'), /does not advertise supportsDataBreakpoints required for dataBreakpointInfo/);
    await assert.rejects(() => session.setDataBreakpoints([]), /does not advertise supportsDataBreakpoints required for setDataBreakpoints/);
    await assert.rejects(() => session.setFunctionBreakpoints([]), /does not advertise supportsFunctionBreakpoints required for setFunctionBreakpoints/);
    await assert.rejects(() => session.setInstructionBreakpoints([]), /does not advertise supportsInstructionBreakpoints required for setInstructionBreakpoints/);
  } finally {
    await session.disconnect(false);
  }
});

test('a supported readMemory request flows through with the adapter payload (positive control)', { timeout: 15000 }, async () => {
  const session = await startedSession(memoryAdapter);
  try {
    assert.equal(session.snapshot().capabilities?.supportsReadMemoryRequest, true);
    const memory = await session.readMemory('0x1000', 4);
    assert.equal(memory.address, '0x1000');
    assert.equal(memory.data, '41424344');
  } finally {
    await session.disconnect(false);
  }
});

test('an adapter without configurationDone support launches without sending it', { timeout: 15000 }, async () => {
  const session = await startedSession(noConfigDoneAdapter);
  try {
    assert.equal(session.snapshot().capabilities?.supportsConfigurationDoneRequest, false);
    assert.equal(session.snapshot().configured, true, 'launch completes even though configurationDone is never sent');
    const threads = await session.threads();
    assert.deepEqual(threads.map((thread) => thread.id), [1]);
  } finally {
    await session.disconnect(false);
  }
});

test('snapshot collection skips unsupported modules and disassembly instead of failing', { timeout: 15000 }, async () => {
  const session = await startedSession(fakeAdapter);
  try {
    const snapshot = await session.runtimeSnapshot({ includeModules: true, includeDisassembly: true });
    assert.equal(snapshot.modules, undefined, 'modules stay absent when the adapter does not advertise supportsModulesRequest');
    assert.equal(snapshot.disassembly, undefined, 'disassembly stays absent without supportsDisassembleRequest');
    assert.notEqual(snapshot.frame, undefined, 'the stopped frame itself is still reported as evidence');
  } finally {
    await session.disconnect(false);
  }
});