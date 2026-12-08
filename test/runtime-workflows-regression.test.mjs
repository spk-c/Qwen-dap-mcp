import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { progressProbe } from '../src/tools/advanced-runtime.js';
import { captureAllThreadHangEvidence, registerHangDiagnosticTool } from '../src/tools/hang-diagnostics.js';
import { registerRuntimeV2Tools } from '../src/tools/runtime-v2.js';
import { traceValue } from '../src/tools/value-tracing.js';

// ---------------------------------------------------------------------------
// F-37 — progress probe must answer a terminal target exit structurally
// ---------------------------------------------------------------------------

function mockProbeSession({ exitOnContinue = true, pauseError } = {}) {
    const events = [{ seq: 1, receivedAt: '2026-12-08T00:00:00.000Z', event: 'output', body: { output: 'baseline' } }];
    let nextSeq = 2;
    let snapshotCount = 0;
    return {
        connection: {
            get recentEvents() { return events; },
            get latestTerminalEvent() {
                const terminal = [...events].reverse().find((record) => record.event === 'exited' || record.event === 'terminated');
                if (!terminal) return undefined;
                const exitCode = terminal.body?.exitCode;
                return { seq: terminal.seq, event: terminal.event, ...(typeof exitCode === 'number' ? { exitCode } : {}) };
            },
        },
        isPostmortem: () => false,
        async runExclusiveLifecycle(_name, fn) { return fn(); },
        async runtimeSnapshot() {
            snapshotCount += 1;
            return {
                thread: { id: 1, name: 'main' },
                frame: { id: 10, name: 'work', line: 5, source: { path: '/proj/work.cpp' }, instructionPointerReference: '0x1000' },
                stack: [{ name: 'work', line: 5, source: { path: '/proj/work.cpp' }, instructionPointerReference: '0x1000' }],
                locals: [],
                registers: [],
                disassembly: [],
                modules: [],
            };
        },
        async continueExecution() {
            if (exitOnContinue) {
                events.push({ seq: nextSeq++, receivedAt: '2026-12-08T00:00:00.100Z', event: 'exited', body: { exitCode: 0 } });
            }
            return { response: {} };
        },
        async threads() { return [{ id: 1, name: 'main' }]; },
        async pause() {
            if (pauseError) {
                throw new Error(pauseError);
            }
            return { response: {} };
        },
        snapshot() {
            return { adapterRunning: true, adapterId: 'lldb', postmortem: false, recentEvents: events.slice(-25), recentAdapterStderr: [] };
        },
        get tests() { return { snapshotCount }; },
    };
}

test('F-37: a terminal target exit ends the progress probe with a structured exit status', async () => {
    const session = mockProbeSession({ exitOnContinue: true, pauseError: 'target exited' });
    const result = await progressProbe(session, { samples: 3, intervalMs: 1 });
    assert.equal(result.classification, 'target-exited');
    assert.ok(result.captures.length >= 1, 'the samples collected before the exit survive as evidence');
    assert.equal(result.status.adapterRunning !== undefined, true);
});

test('F-37: a non-terminal pause failure is reported instead of discarding the probe', async () => {
    const session = mockProbeSession({ exitOnContinue: false, pauseError: 'pause timed out' });
    const result = await progressProbe(session, { samples: 3, intervalMs: 1 });
    assert.equal(result.classification, 'pause-failed');
    assert.equal(result.pauseFailure, 'pause timed out');
    assert.ok(result.captures.length >= 1, 'collected samples stay valid evidence');
});

test('N-5: the progress probe aborts at its aggregate deadline instead of spending every request timeout', async () => {
    const events = [{ seq: 1, receivedAt: '2026-12-08T00:00:00.000Z', event: 'output', body: { output: 'baseline' } }];
    const session = {
        requestTimeoutMs: 1,
        connection: { get recentEvents() { return events; }, get latestTerminalEvent() { return undefined; } },
        isPostmortem: () => false,
        async runExclusiveLifecycle(_name, fn) { return fn(); },
        async runtimeSnapshot() {
            return {
                thread: { id: 1, name: 'main' },
                frame: { id: 10, name: 'work', line: 5, source: { path: '/proj/work.cpp' }, instructionPointerReference: '0x1000' },
                stack: [],
                locals: [],
                registers: [],
                disassembly: [],
                modules: [],
            };
        },
        async continueExecution() {
            // One resume overruns the whole aggregate budget below.
            await new Promise((resolve) => setTimeout(resolve, 4200));
            return { response: {} };
        },
        async threads() { return [{ id: 1, name: 'main' }]; },
        async pause() { return { response: {} }; },
        snapshot() {
            return { adapterRunning: true, adapterId: 'lldb', postmortem: false, recentEvents: events.slice(-25), recentAdapterStderr: [] };
        },
    };
    // Aggregate = 2 samples × (2 × 1000 ms resume budget + 25 ms interval + 2 × 1 ms read
    // budget) = 4054 ms; the single 4200 ms resume exhausts it and the next iteration aborts.
    await assert.rejects(() => progressProbe(session, { samples: 2, intervalMs: 25 }),
        /deadline exceeded for progress-probe/);
});

// ---------------------------------------------------------------------------
// F-38 — hang capture must surface dropped threads instead of truncating silently
// ---------------------------------------------------------------------------

function mockHangSession(threadCount) {
    const threads = Array.from({ length: threadCount }, (_, index) => ({ id: index + 1, name: `thread-${index + 1}` }));
    return {
        async threads() { return threads; },
        async stackTrace(threadId) {
            return [{ id: threadId * 100, name: 'worker', line: 5, source: { path: '/project/work.cpp' } }];
        },
        async scopes(frameId) {
            return [{ name: 'Locals', variablesReference: frameId, indexedVariables: 0 }];
        },
        async variables() {
            return [{ name: 'mutex', type: 'pthread_mutex_t*', value: '0xabc123' }];
        },
        snapshot() { return { adapterId: 'lldb', capabilities: {} }; },
    };
}

test('F-38: hang capture reports the dropped-thread count when maxThreads truncates', async () => {
    const session = mockHangSession(5);
    const result = await captureAllThreadHangEvidence(session, { maxThreads: 2 });
    assert.equal(result.truncated, true, 'truncation is marked explicitly');
    assert.equal(result.totalThreads, 5);
    assert.equal(result.capturedThreads, 2);
    assert.equal(result.threads.length, 2);
});

test('F-38: the hang tool response carries the truncation marker', async () => {
    const session = mockHangSession(5);
    session.isPostmortem = () => false;
    session.runExclusiveLifecycle = async (_name, fn) => fn();
    session.snapshot = () => ({
        adapterRunning: true,
        adapterId: 'lldb',
        postmortem: false,
        recentEvents: [{ seq: 1, event: 'stopped', body: { threadId: 1, allThreadsStopped: true } }],
        recentAdapterStderr: [],
    });
    const tools = new Map();
    const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
    registerHangDiagnosticTool(server, session);
    const result = await tools.get('debug_this_hang').handler({ mode: 'current', maxThreads: 2 });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.evidence.length, 2);
    assert.equal(result.structuredContent.threadEvidenceTruncation.truncated, true);
    assert.equal(result.structuredContent.threadEvidenceTruncation.totalThreads, 5);
    assert.equal(result.structuredContent.threadEvidenceTruncation.capturedThreads, 2);
});

// ---------------------------------------------------------------------------
// F-39 — reverse lifetime walk must respect the aggregate timeout
// ---------------------------------------------------------------------------

function mockLifetimeSession(stepBackTimeouts, supportsStepBack = true) {
    return {
        connection: {},
        isPostmortem: () => false,
        async runExclusiveLifecycle(_name, fn) { return fn(); },
        snapshot() {
            return {
                adapterRunning: true,
                adapterId: 'rr',
                postmortem: false,
                capabilities: { supportsStepBack },
                recentEvents: [],
                recentAdapterStderr: [],
            };
        },
        async runtimeSnapshot() {
            return {
                thread: { id: 1, name: 'main' },
                frame: { id: 3, name: 'mutate', line: 12, source: { path: '/proj/worker.cpp' }, instructionPointerReference: '0x1010' },
                stack: [],
                locals: [{ name: 'ptr', type: 'Widget*', value: '0x1234' }],
                registers: [],
                disassembly: [],
                modules: [],
            };
        },
        async stepBack(_threadId, _waitForStop, timeoutMs) {
            stepBackTimeouts.push(timeoutMs);
            return { reverse: true };
        },
    };
}

test('F-39: every reverse stepBack is clamped to the aggregate timeout', async () => {
    const stepBackTimeouts = [];
    const session = mockLifetimeSession(stepBackTimeouts, true);
    const tools = new Map();
    const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
    registerRuntimeV2Tools(server, session);
    const result = await tools.get('debug_trace_lifetime').handler({ name: 'ptr', direction: 'reverse', reverseSteps: 3, timeoutMs: 2000 });
    assert.equal(result.isError, undefined);
    assert.ok(stepBackTimeouts.length >= 1, 'the reverse walk actually ran');
    assert.ok(stepBackTimeouts.every((timeout) => timeout > 0 && timeout <= 2000), `each step respects the 2000ms aggregate bound, got ${stepBackTimeouts.join(', ')}`);
});

test('F-39: the reverse walk aborts as a structured error once the aggregate deadline passes', async () => {
    const stepBackTimeouts = [];
    const fastSession = mockLifetimeSession(stepBackTimeouts, true);
    const session = {
        ...fastSession,
        async stepBack(threadId, waitForStop, timeoutMs) {
            stepBackTimeouts.push(timeoutMs);
            await new Promise((resolve) => setTimeout(resolve, 1200));
            return { reverse: true };
        },
    };
    const tools = new Map();
    const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
    registerRuntimeV2Tools(server, session);
    const result = await tools.get('debug_trace_lifetime').handler({ name: 'ptr', direction: 'reverse', reverseSteps: 3, timeoutMs: 1000 });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /deadline exceeded/i);
    assert.equal(stepBackTimeouts.length, 1, 'the walk stops at the expired deadline instead of starting another step');
    assert.ok(stepBackTimeouts[0] > 0 && stepBackTimeouts[0] <= 1000);
});

// ---------------------------------------------------------------------------
// F-40 — value tracing must follow the stopped event thread per iteration
// ---------------------------------------------------------------------------

function mockThreadSwitchSession() {
    const connection = new EventEmitter();
    let value = 0;
    let active = [{ dataId: 'previous-watch', accessType: 'write' }];
    const snapshots = [];
    return {
        connection,
        isPostmortem: () => false,
        async runExclusiveLifecycle(_name, fn) { return fn(); },
        snapshot: () => ({ adapterId: 'lldb', capabilities: { supportsDataBreakpoints: true } }),
        async runtimeSnapshot(opts) {
            snapshots.push(opts);
            const threadId = opts.threadId ?? 8;
            return {
                thread: { id: threadId, name: `thread${threadId}` },
                frame: { id: 3, name: 'mutate', line: 12, source: { path: '/project/worker.cpp' }, instructionPointerReference: '0x1010' },
                locals: [{ name: 'count', evaluateName: 'this->count', type: 'int', value: String(value) }],
                registers: [],
                disassembly: [],
            };
        },
        async dataBreakpointInfo() { return { dataId: 'count-watch', accessTypes: ['write'] }; },
        dataBreakpointConfiguration() { return active; },
        async setDataBreakpoints(items) { active = items; return { breakpoints: items.map(() => ({ verified: true })) }; },
        async continueExecution() {
            value += 1;
            queueMicrotask(() => {
                connection.emit('event', { event: 'stopped', body: { reason: 'data breakpoint', threadId: 8 } });
            });
            return {};
        },
        async pause() {},
        get tests() { return { snapshots }; },
    };
}

test('F-40: the writer watch follows the stopped event thread after a thread switch', async () => {
    const session = mockThreadSwitchSession();
    const result = await traceValue(session, { name: 'count', threadId: 7, maxStops: 2, timeoutMs: 6000, perStopTimeoutMs: 2000 });
    assert.equal(result.stopReason, 'max-stops');
    const threadIds = session.tests.snapshots.map((snapshot) => snapshot.threadId);
    // initial(7) -> iter0 before(7) -> iter0 after(8) -> iter1 before(follows 8) -> iter1 after(8)
    assert.equal(threadIds[3], 8, 'the second writer watch inspects the event thread, not the pinned initial thread');
});