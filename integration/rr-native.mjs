// Run explicitly with RUN_RR_TESTS=1 on a Linux host with a real rr install.
// Records the compiled fixture under rr, starts the managed loopback replay
// endpoint, and attaches GDB DAP to verify breakpoint, stack, locals and the
// recorded crash stop. Hosts without rr skip with the documented reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer as netServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { GuardedDapSession } from '../src/dap/guarded-session.js';
import { discoverGdbDap, buildGdbDapRemoteAttachConfiguration } from '../src/adapters/gdb-dap.js';
import { discoverRr, recordWithRr } from '../src/adapters/rr.js';
import { ManagedRrReplay } from '../src/adapters/rr-replay.js';

const active = process.env.RUN_RR_TESTS === '1';
const debuggerPath = process.env.NATIVE_DAP_PATH;
const program = process.env.NATIVE_DAP_BINARY;
const rrPath = process.env.RR_PATH;
const source = fileURLToPath(new URL('./fixture/native-debug.cpp', import.meta.url));
const line = readFileSync(source, 'utf8').split(/\r?\n/).findIndex((s) => s.includes('NATIVE_BREAKPOINT')) + 1;

let rrAvailable = true;
let rrSkipReason = 'rr record/replay is supported only on Linux hosts with an installed rr executable.';
if (active) {
    assert.ok(debuggerPath && existsSync(debuggerPath), 'NATIVE_DAP_PATH must be the real gdb executable');
    assert.ok(program && existsSync(program), 'NATIVE_DAP_BINARY must be a compiled fixture');
    assert.ok(line > 0, 'Fixture breakpoint marker missing');
    try {
        discoverRr({ ...(rrPath ? { explicitPath: rrPath } : {}) });
    }
    catch (error) {
        rrAvailable = false;
        rrSkipReason = error instanceof Error ? error.message : String(error);
    }
}

async function availablePort() {
    const server = netServer();
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    await new Promise((resolve) => server.close(resolve));
    return port;
}

function recordFixture(recordArgs) {
    const traceRoot = mkdtempSync(join(tmpdir(), 'qwen-rr-e2e-'));
    const traceDir = join(traceRoot, 'trace');
    const recorded = recordWithRr({
        program,
        args: recordArgs,
        traceDir,
        timeoutMs: 120_000,
        ...(rrPath ? { rrPath } : {}),
    });
    return { traceDir, recorded };
}

async function withReplay(recordArgs, verify) {
    const { traceDir, recorded } = recordFixture(recordArgs);
    assert.ok(recorded.success && existsSync(traceDir) && readdirSync(traceDir).length > 0,
        `rr record must succeed and produce a non-empty trace directory (exit ${String(recorded.exitStatus)}, signal ${String(recorded.signal)}): ${(recorded.stderr || recorded.stdout || 'no output').slice(-400)}`);
    const port = await availablePort();
    const replay = new ManagedRrReplay();
    const session = new GuardedDapSession({
        dapPolicyMode: 'standard',
        holGuardEvaluator: { enabled: false, evaluate: async () => ({ allow: true }) },
    });
    try {
        await replay.start({
            traceDir,
            port,
            readyTimeoutMs: 15_000,
            ...(rrPath ? { rrPath } : {}),
        });
        assert.equal(replay.status().running, true, 'The managed rr replay process must stay alive');
        const adapter = discoverGdbDap({ explicitPath: debuggerPath });
        await session.start({
            command: adapter.command,
            args: adapter.args,
            adapterId: 'gdb',
            requestTimeoutMs: 20_000,
        });
        const stopped = session.connection.waitForEvent('stopped', 30_000);
        void stopped.catch(() => undefined);
        const attached = await session.attach(
            buildGdbDapRemoteAttachConfiguration({ host: '127.0.0.1', port, program, policyEnv: {} }),
            [{ source, lines: [line] }],
        );
        assert.equal(attached.request, 'attach');
        assert.equal(session.snapshot().configured, true);
        let event = await stopped;
        if (event.body?.reason !== 'breakpoint') {
            const next = session.connection.waitForEvent('stopped', 30_000);
            void next.catch(() => undefined);
            await session.continueExecution(event.body?.threadId ?? (await session.threads())[0]?.id, false);
            event = await next;
        }
        assert.equal(event.body?.reason, 'breakpoint', 'Expected the fixture source breakpoint under rr replay');
        await verify(session, event.body?.threadId ?? (await session.threads())[0]?.id);
    }
    finally {
        await session.disconnect(true).catch(() => undefined);
        await replay.stop();
        assert.equal(session.connection.isRunning, false, 'Debugger adapter should be stopped');
        assert.equal(session.connection.pending.size, 0, 'No outstanding DAP requests may survive shutdown');
        assert.equal(replay.status().running, false, 'The owned rr replay process must have exited');
    }
}

test('rr record/replay: breakpoint, stack, locals and clean exit under real rr', { skip: !active || !rrAvailable, timeout: 150_000 }, async () => {
    await withReplay([], async (session, threadId) => {
        assert.ok(Number.isInteger(threadId), 'Stopped thread must have ID');
        const frames = await session.stackTrace(threadId);
        assert.ok(frames.length > 0, 'Need a native stack under rr replay');
        assert.match(frames[0].name, /debug_probe/i, 'Top frame should be the fixture');
        const scopes = await session.scopes(frames[0].id);
        let vars = [];
        for (const scope of scopes.filter((s) => s.variablesReference > 0).slice(0, 3))
            vars.push(...await session.variables(scope.variablesReference, 0, 30));
        assert.ok(vars.some((v) => /value|observed/.test(v.name)), 'Inspect C++ fixture variables');
        const exit = session.connection.waitForEvent('exited', 30_000);
        void exit.catch(() => undefined);
        await session.continueExecution(threadId, false);
        const event = await exit;
        assert.equal(event.body?.exitCode, 0, 'Normal fixture must exit successfully under replay');
    });
});

test('rr record/replay: recorded crash replays to a fresh signal/exception stop', { skip: !active || !rrAvailable, timeout: 150_000 }, async () => {
    await withReplay(['crash'], async (session, threadId) => {
        const stop = session.connection.waitForEvent('stopped', 30_000);
        void stop.catch(() => undefined);
        await session.continueExecution(threadId, false);
        const event = await stop;
        assert.ok(['exception', 'signal'].includes(event.body?.reason),
            'Replayed crash must stop with exception/signal: ' + JSON.stringify(event.body));
        const crashThread = event.body?.threadId ?? threadId;
        const frames = await session.stackTrace(crashThread);
        assert.ok(frames.some((f) => /crash_marker/i.test(f.name)),
            'Crash stack should contain crash_marker: ' + frames.map((f) => f.name).join(', '));
        const snapshot = await session.runtimeSnapshot({ includeDisassembly: false, includeModules: false, includeExceptionInfo: false });
        assert.ok(snapshot.frame, 'Crash snapshot missing top frame');
    });
});

test('rr discovery reports the documented host support state', { skip: !active }, () => {
    if (!rrAvailable) {
        assert.match(rrSkipReason, /rr/i, 'Skip reason must name rr');
        return;
    }
    const discovered = discoverRr({ ...(rrPath ? { explicitPath: rrPath } : {}) });
    assert.match(discovered.version, /\brr\b/i, 'Discovered rr must report a version');
});