// P3.15: real runtime paths of DapSession that the smoke-style suites never
// reached — breakpoint/evaluate/step-back happy paths, the GDB variables
// paging retry, the full runtimeSnapshot collection paths (locals dedupe,
// registers, disassembly, modules, exception info, collectionErrors), the
// initialize/launch failure paths, the GDB launch ordering variants and the
// thread-stop-wait filter/guard branches. All against the deterministic rich
// fixture; no real debugger process.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { DapSession } from '../src/dap/session.js';
import { DapTimeoutError } from '../src/dap/errors.js';

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter-rich.mjs', import.meta.url));

function env(flags) {
    return { ...process.env, ...flags };
}

async function startedSession(adapterId = 'lldb', flags = {}, program = 'fake-debuggee') {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId, env: env(flags), requestTimeoutMs: 5000 });
    await session.launch({ program });
    // Consume the launch entry stop event (includeRecent also catches the case
    // where it was already emitted) so later stop waits only end via their own
    // stopped event, deadline, adapter exit or abort — same pattern as the
    // thread-stop-wait regression suite.
    await session.connection.waitForEvent('stopped', 5000, undefined, true);
    return session;
}

test('start rejects an out-of-range requestTimeoutMs before spawning the adapter', async () => {
    const session = new DapSession();
    for (const value of [500, 120_001, 0, 1.5, '5000', Number.MAX_SAFE_INTEGER + 1]) {
        await assert.rejects(
            () => session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: value }),
            /requestTimeoutMs must be a safe integer between 1000 and 120000/,
            String(value),
        );
    }
});

test('start stops the connection when initialize fails', async () => {
    const session = new DapSession();
    await assert.rejects(
        () => session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', env: env({ RICH_INITIALIZE_FAIL: '1' }), requestTimeoutMs: 5000 }),
        /initialize failed/,
    );
    assert.equal(session.initialized, false);
    assert.equal(session.capabilities, undefined);
    assert.equal(session.connection.isRunning, false);
});

test('launch surfaces an immediate request failure and resets the session state', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', env: env({ RICH_LAUNCH_FAIL: '1' }), requestTimeoutMs: 5000 });
    try {
        await assert.rejects(() => session.launch({ program: 'fake-debuggee' }), /launch failed/);
        assert.equal(session.configured, false);
        assert.equal(session.activeRequest, undefined);
        assert.equal(session.stateUncertain, false);
    }
    finally {
        // Without disconnect the fixture adapter stays alive and keeps the
        // test runner's event loop referenced.
        await session.disconnect(false);
    }
});

test('configured-only operations fail with an actionable message before launch', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: 5000 });
    try {
        await assert.rejects(() => session.threads(), /has not been launched or attached yet/);
        await assert.rejects(() => session.stackTrace(1), /has not been launched or attached yet/);
    }
    finally {
        await session.disconnect(false);
    }
});

test('breakpoint, data-breakpoint and exception configuration round-trips', async () => {
    const session = await startedSession();
    try {
        const sourceBreakpoints = await session.setBreakpoints('/tmp/app.cpp', [3, 7]);
        assert.deepEqual(sourceBreakpoints, [{ verified: true, line: 3 }, { verified: true, line: 7 }]);
        const functionBreakpoints = await session.setFunctionBreakpoints([{ name: 'main' }]);
        assert.deepEqual(functionBreakpoints, [{ verified: true }]);
        const instructionBreakpoints = await session.setInstructionBreakpoints([{ instructionReference: '0x7ff60900' }]);
        assert.deepEqual(instructionBreakpoints, [{ verified: true }]);
        const info = await session.dataBreakpointInfo('counter');
        assert.equal(info.dataId, '0x7ff60900');
        assert.equal(info.description, 'counter');
        assert.equal(info.canPersist, true);
        const configured = await session.setDataBreakpoints([{ dataId: '0x1000', accessType: 'write', name: 'counter' }]);
        assert.equal(configured[0].verified, true);
        const state = session.dataBreakpointConfiguration();
        assert.equal(state.length, 1);
        assert.equal(state[0].dataId, '0x1000');
        state[0].dataId = 'mutated';
        assert.equal(session.dataBreakpointConfiguration()[0].dataId, '0x1000', 'the state copy must not alias the stored breakpoints');
        const exceptionBreakpoints = await session.setExceptionBreakpoints(['all']);
        assert.deepEqual(exceptionBreakpoints, [{ verified: true, breakMode: 'automatic' }]);
    }
    finally {
        await session.disconnect(false);
    }
});

test('evaluate returns the adapter result and works without a frame id', async () => {
    const session = await startedSession();
    try {
        const withFrame = await session.evaluate('count', 1);
        assert.equal(withFrame.result, '42');
        assert.equal(withFrame.evaluateName, 'count');
        const withoutFrame = await session.evaluate('count + 1');
        assert.equal(withoutFrame.result, '42');
    }
    finally {
        await session.disconnect(false);
    }
});

test('pause/continue/step/reverse commands wait for their stopped event', async () => {
    const session = await startedSession();
    try {
        // Only waiting commands in this test: each registers its stop wait
        // before sending its command, so a no-wait command's unobserved stop
        // event can never contaminate the next wait.
        const paused = await session.pause(1);
        assert.equal(paused.requestedAction, 'pause');
        assert.equal(paused.stopped.threadId, 1);
        assert.equal(paused.stopped.reason, 'pause');
        const continued = await session.continueExecution(1);
        assert.equal(continued.stopped.reason, 'breakpoint');
        for (const action of ['next', 'stepIn', 'stepOut']) {
            const stepped = await session.step(action, 1);
            assert.equal(stepped.stopped.reason, 'step');
        }
        const reversed = await session.reverseContinue(1);
        assert.equal(reversed.stopped.reason, 'step');
        const steppedBack = await session.stepBack(1);
        assert.equal(steppedBack.stopped.reason, 'step');
    }
    finally {
        await session.disconnect(false);
    }
});

test('no-wait pause and continue return without a stopped body', async () => {
    const session = await startedSession();
    try {
        const pausedNoWait = await session.pause(1, false);
        assert.equal(pausedNoWait.requestedAction, 'pause');
        assert.equal(pausedNoWait.stopped, undefined);
        const continuedNoWait = await session.continueExecution(1, false);
        assert.equal(continuedNoWait.stopped, undefined);
    }
    finally {
        await session.disconnect(false);
    }
});

test('failed mutations cancel their pending stop wait and re-throw', async () => {
    const session = await startedSession('lldb', { RICH_STATE_FAIL: '1' });
    try {
        await assert.rejects(() => session.continueExecution(1), /mutation failed/);
        await assert.rejects(() => session.step('next', 1), /mutation failed/);
        await assert.rejects(() => session.reverseContinue(1), /mutation failed/);
        await assert.rejects(() => session.stepBack(1), /mutation failed/);
        assert.equal(session.stateUncertain, false, 'a plain request failure must not mark the state uncertain');
    }
    finally {
        await session.disconnect(false);
    }
});

test('the non-GDB launch path applies breakpoint groups before configurationDone', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: 5000 });
    try {
        const result = await session.launch({ program: 'fake-debuggee' }, [{ source: '/tmp/app.cpp', lines: [3, 7] }]);
        assert.equal(result.request, 'launch');
        assert.equal(result.breakpoints.length, 1);
        assert.deepEqual(result.breakpoints[0].breakpoints, [{ verified: true, line: 3 }, { verified: true, line: 7 }]);
        assert.equal(session.configured, true);
    }
    finally {
        await session.disconnect(false);
    }
});

test('a foreign-thread stop does not end the thread stop wait', async () => {
    const session = await startedSession();
    try {
        const wait = session.createThreadStopWait(1, 5000);
        void wait.promise.catch(() => undefined);
        session.connection.emit('event:stopped', { seq: 1, type: 'event', event: 'stopped', body: { threadId: 2, reason: 'pause', allThreadsStopped: false } });
        const raced = await Promise.race([
            wait.promise.then(() => 'resolved'),
            new Promise((resolve) => setTimeout(() => resolve('pending'), 60)),
        ]);
        assert.equal(raced, 'pending', 'a stop for another thread must be ignored');
        session.connection.emit('event:stopped', { seq: 2, type: 'event', event: 'stopped', body: { threadId: 1, reason: 'pause', allThreadsStopped: true } });
        const event = await wait.promise;
        assert.equal(event.body.threadId, 1);
        wait.cancel();
    }
    finally {
        await session.disconnect(false);
    }
});

test('pause cancels its stop wait when the pause request fails', async () => {
    const session = await startedSession('lldb', { RICH_PAUSE_FAIL: '1' });
    try {
        await assert.rejects(() => session.pause(1), /pause failed/);
    }
    finally {
        await session.disconnect(false);
    }
});

test('thread stop wait rejects on adapter exit, adapter error and deadline', async () => {
    const session = await startedSession();
    try {
        const exitWait = session.createThreadStopWait(1, 5000);
        void exitWait.promise.catch(() => undefined);
        session.connection.emit('adapterExit', { code: 0, signal: null });
        await assert.rejects(() => exitWait.promise, /adapter exited while waiting for event 'stopped'/);
        const errorWait = session.createThreadStopWait(1, 5000);
        void errorWait.promise.catch(() => undefined);
        session.connection.emit('adapterError', new Error('boom'));
        await assert.rejects(() => errorWait.promise, /boom/);
        const timeoutWait = session.createThreadStopWait(1, 30);
        void timeoutWait.promise.catch(() => undefined);
        await assert.rejects(() => timeoutWait.promise, DapTimeoutError);
    }
    finally {
        await session.disconnect(false);
    }
});

test('a timed-out mutation marks the session state uncertain until reset', { timeout: 15000 }, async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', env: env({ RICH_PAUSE_SILENT: '1' }), requestTimeoutMs: 1000 });
    await session.launch({ program: 'fake-debuggee' });
    try {
        await assert.rejects(() => session.pause(1, false), DapTimeoutError);
        assert.equal(session.stateUncertain, true);
        await assert.rejects(() => session.threads(), /state is uncertain/);
        await assert.rejects(() => session.launch({ program: 'again' }), /state is uncertain/);
    }
    finally {
        await session.disconnect(false);
    }
    assert.equal(session.stateUncertain, false);
});

test('variables rejects non-positive references and retries the GDB paging error', async () => {
    const session = await startedSession('gdb', { RICH_GDB_PAGING_RETRY: '1' });
    try {
        for (const reference of [0, -1, 1.5, '100']) {
            await assert.rejects(() => session.variables(reference), /variablesReference must be a positive safe integer/, String(reference));
        }
        // The first paged request fails with "list index out of range"; the
        // session retries without paging and slices locally: start=1, count=1
        // of [x, x, y] is the second x.
        const page = await session.variables(100, 1, 1);
        assert.deepEqual(page, [{ name: 'x', value: '1', type: 'int', variablesReference: 0 }]);
    }
    finally {
        await session.disconnect(false);
    }
});

test('variables re-throws unrelated adapter errors outside the GDB paging case', async () => {
    const session = await startedSession('lldb', { RICH_VARIABLES_THROW: '1' });
    try {
        await assert.rejects(() => session.variables(100, 0, 10), /locals unreadable/);
    }
    finally {
        await session.disconnect(false);
    }
});

test('stackTrace validates the level bound', async () => {
    const session = await startedSession();
    try {
        await assert.rejects(() => session.stackTrace(1, 0, 0), /levels must be a safe integer between 1 and 200/);
        await assert.rejects(() => session.stackTrace(1, 0, 201), /levels must be a safe integer between 1 and 200/);
        const frames = await session.stackTrace(1, 0, 12);
        assert.equal(frames.length, 1);
    }
    finally {
        await session.disconnect(false);
    }
});

test('runtimeSnapshot collects deduped locals, registers, disassembly and stopped state', async () => {
    const session = await startedSession();
    try {
        const snapshot = await session.runtimeSnapshot();
        assert.equal(snapshot.stopped.reason, 'entry');
        assert.equal(snapshot.thread.id, 1);
        assert.deepEqual(snapshot.locals, [
            { name: 'x', value: '1', type: 'int', variablesReference: 0 },
            { name: 'y', value: '2', type: 'int', variablesReference: 0 },
        ], 'duplicate locals must be deduped');
        assert.deepEqual(snapshot.registers, [{ name: 'eax', value: '0x0', type: 'uint', variablesReference: 0 }]);
        assert.ok(Array.isArray(snapshot.disassembly) && snapshot.disassembly.length > 0);
        assert.equal(snapshot.modules, undefined);
        assert.equal(snapshot.exception, undefined);
        assert.equal(snapshot.collectionErrors, undefined);
        assert.ok(snapshot.symbolHealth);
    }
    finally {
        await session.disconnect(false);
    }
});

test('runtimeSnapshot includes modules and exception info when requested', async () => {
    const session = await startedSession('lldb', { RICH_LAUNCH_STOP_REASON: 'exception' });
    try {
        const snapshot = await session.runtimeSnapshot({ includeModules: true, includeExceptionInfo: true });
        assert.equal(snapshot.stopped.reason, 'exception');
        assert.equal(snapshot.modules.length, 2);
        assert.equal(snapshot.modules[0].name, 'app.exe');
        assert.equal(snapshot.exception.exceptionId, 'SIGSEGV');
        assert.ok(snapshot.symbolHealth);
    }
    finally {
        await session.disconnect(false);
    }
});

test('runtimeSnapshot selects an explicitly requested thread', async () => {
    const session = await startedSession('lldb', { RICH_TWO_THREADS: '1' });
    try {
        const snapshot = await session.runtimeSnapshot({ threadId: 2 });
        assert.equal(snapshot.thread.id, 2);
    }
    finally {
        await session.disconnect(false);
    }
});

test('runtimeSnapshot records collectionErrors when every collection path fails', async () => {
    const session = await startedSession('lldb', {
        RICH_VARIABLES_THROW: '1',
        RICH_MODULES_THROW: '1',
        RICH_DISASSEMBLE_THROW: '1',
    });
    try {
        const snapshot = await session.runtimeSnapshot({ includeModules: true });
        assert.deepEqual(snapshot.locals, []);
        assert.deepEqual(snapshot.registers, []);
        assert.equal(snapshot.disassembly, undefined);
        assert.equal(snapshot.modules, undefined);
        const operations = snapshot.collectionErrors.map((entry) => entry.operation);
        assert.deepEqual(operations.sort(), ['disassembly', 'locals', 'modules', 'registers']);
        assert.match(snapshot.collectionErrors.find((entry) => entry.operation === 'locals').message, /Locals: .*locals unreadable/);
    }
    finally {
        await session.disconnect(false);
    }
});

test('runtimeSnapshot reports no stopped state when the adapter never stopped', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', env: env({ RICH_NO_ENTRY_STOP: '1' }), requestTimeoutMs: 5000 });
    try {
        await session.launch({ program: 'fake-debuggee' });
        const snapshot = await session.runtimeSnapshot();
        assert.equal(snapshot.stopped, undefined, 'without any stopped event the snapshot must not fabricate a stopped body');
        assert.equal(snapshot.thread.id, 1);
        assert.ok(snapshot.locals.length > 0);
    }
    finally {
        await session.disconnect(false);
    }
});

test('runtimeSnapshot drops the stopped state after exited/terminated events', async () => {
    for (const endEvent of ['exited', 'terminated']) {
        const session = await startedSession('lldb', { RICH_CONTINUE_END: endEvent });
        try {
            await session.continueExecution(1, false);
            const snapshot = await session.runtimeSnapshot();
            assert.equal(snapshot.stopped, undefined, `the ${endEvent} event must invalidate the stopped body`);
        }
        finally {
            await session.disconnect(false);
        }
    }
});

test('the GDB launch path sets breakpoints, completes configuration and launches', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'gdb', requestTimeoutMs: 5000 });
    try {
        const result = await session.launch({ program: 'fake-debuggee' }, [{ source: '/tmp/app.cpp', lines: [3, 7] }]);
        assert.equal(result.request, 'launch');
        assert.equal(result.breakpoints.length, 1);
        assert.deepEqual(result.breakpoints[0].breakpoints, [{ verified: true, line: 3 }, { verified: true, line: 7 }]);
        assert.equal(session.configured, true);
    }
    finally {
        await session.disconnect(false);
    }
});

test('the GDB launch path accepts the deferred configurationDone form', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'gdb', env: env({ RICH_GDB_DEFER: '1' }), requestTimeoutMs: 5000 });
    try {
        const result = await session.launch({ program: 'fake-debuggee' });
        assert.equal(result.request, 'launch');
        assert.equal(session.configured, true);
        assert.equal(session.stateUncertain, false);
    }
    finally {
        await session.disconnect(false);
    }
});

test('the GDB launch path re-throws non-defer configurationDone errors', async () => {
    const session = new DapSession();
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'gdb', env: env({ RICH_GDB_CONF_FAIL: '1' }), requestTimeoutMs: 5000 });
    try {
        await assert.rejects(() => session.launch({ program: 'fake-debuggee' }), /configuration rejected/);
        assert.equal(session.configured, false);
        assert.equal(session.activeRequest, undefined);
    }
    finally {
        await session.disconnect(false);
    }
});

test('disconnect tolerates an adapter that exits before acknowledging', async () => {
    const session = await startedSession('lldb', { RICH_DISCONNECT_EXIT: '1' });
    await session.disconnect(false);
    assert.equal(session.initialized, false);
    assert.equal(session.configured, false);
});

test('snapshot reports the full session identity and bounded event tails', async () => {
    const session = await startedSession();
    session.sessionId = 'runtime-paths';
    try {
        const snapshot = session.snapshot();
        assert.equal(snapshot.sessionId, 'runtime-paths');
        assert.equal(snapshot.adapterRunning, true);
        assert.equal(typeof snapshot.adapterPid, 'number');
        assert.equal(snapshot.initialized, true);
        assert.equal(snapshot.configured, true);
        assert.equal(snapshot.activeRequest, 'launch');
        assert.equal(snapshot.adapterId, 'lldb');
        assert.ok(snapshot.capabilities);
        assert.ok(Array.isArray(snapshot.recentEvents));
        assert.ok(snapshot.recentEvents.length <= 25);
        assert.ok(Array.isArray(snapshot.recentAdapterStderr));
        assert.ok(snapshot.recentAdapterStderr.length <= 25);
    }
    finally {
        await session.disconnect(false);
    }
});