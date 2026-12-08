// Run explicitly with RUN_RR_TESTS=1 on a Linux host with a real rr install.
// Records the compiled fixture under rr, starts the managed loopback replay
// endpoint, and attaches GDB DAP to verify breakpoint, stack, locals and the
// recorded crash stop. Hosts without rr skip with the documented reason; when
// the installed rr does not recognize the host CPU microarchitecture, a probe
// record skips the record/replay tests with the concrete rr output.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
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
let pmuAvailable = true;
let pmuSkipReason = 'The hardware PMU probe only runs on the Linux test host.';
let cpuRecognized = true;
let cpuSkipReason = '';

// x86 registers its hardware PMU as the 'cpu' event source; ARM and other
// hosts expose names like armv8_pmuv3_0. Any such device means PERF_TYPE_RAW
// resolves for perf_event_open, which is what rr record needs. Hosted runners
// sometimes expose only the software and msr sources, so record/replay skips
// with the concrete host state instead of failing opaquely.
function detectHardwarePmu() {
    const devicesDir = '/sys/bus/event_source/devices';
    let names;
    try {
        names = readdirSync(devicesDir);
    }
    catch (error) {
        return { available: false, detail: `${devicesDir} is not readable (${error instanceof Error ? error.message : String(error)})` };
    }
    const hardware = names.filter((name) => name === 'cpu' || /pmu/i.test(name));
    if (hardware.length === 0) {
        return { available: false, detail: `no hardware PMU device under ${devicesDir} (found: ${names.join(', ') || 'nothing'})` };
    }
    return { available: true, detail: `hardware PMU devices: ${hardware.join(', ')}` };
}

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
    const pmu = detectHardwarePmu();
    pmuAvailable = pmu.available;
    pmuSkipReason = pmu.detail;
    // rr resolves the CPU microarchitecture from a static CPUID table at
    // record initialization and hard-FATALs on models it does not know yet
    // (for example Granite Rapids cpu_type 0xa06d0 on rr 5.7.0). Probe one
    // real record so an unrecognized host CPU skips with the concrete rr
    // output instead of failing opaquely inside every test.
    if (rrAvailable && pmuAvailable) {
        const probeRoot = mkdtempSync(join(tmpdir(), 'qwen-rr-cpu-probe-'));
        try {
            const probe = recordWithRr({
                program,
                args: [],
                traceDir: join(probeRoot, 'trace'),
                timeoutMs: 60_000,
                rrArgs: ['-F'],
                ...(rrPath ? { rrPath } : {}),
            });
            if (!probe.success) {
                const output = `${probe.stderr}\n${probe.stdout}`;
                if (/CPU (?:type|family)[^\n]*unknown/i.test(output)) {
                    cpuRecognized = false;
                    const tail = output.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(-2).join(' | ');
                    cpuSkipReason = `rr ${probe.rr.version} does not recognize this host CPU microarchitecture: ${tail}`;
                }
            }
        }
        catch {
            // Any other probe problem is surfaced by the tests themselves.
        }
        finally {
            rmSync(probeRoot, { recursive: true, force: true });
        }
    }
}

function rrTestSkip() {
    if (!active)
        return 'RUN_RR_TESTS is not set';
    if (!rrAvailable)
        return rrSkipReason;
    if (!pmuAvailable)
        return `Hardware PMU unavailable: ${pmuSkipReason}`;
    if (!cpuRecognized)
        return cpuSkipReason;
    return false;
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
        // -F forces past the arch-bug checkpoints (Xen PMI, freeze_on_smi,
        // Zen SpecLockMap) that would otherwise hard-stop recording on
        // imperfectly configured hosts.
        rrArgs: ['-F'],
        ...(rrPath ? { rrPath } : {}),
    });
    return { traceDir, recorded };
}

async function withReplay(recordArgs, verify) {
    const { traceDir, recorded } = recordFixture(recordArgs);
    // rr propagates the tracee's fatal signal (RecordCommand.cc). A crash
    // recording is only accepted for this deliberate SIGSEGV fixture, and
    // must still replay to the crash_marker stack below.
    const expectedStatus = recordArgs[0] === 'crash'
        ? recorded.exitStatus === null && recorded.signal === 'SIGSEGV'
        : recorded.success && recorded.exitStatus === 0;
    assert.ok(expectedStatus && existsSync(traceDir) && readdirSync(traceDir).length > 0,
        `rr record must produce the expected status and a non-empty trace directory (exit ${String(recorded.exitStatus)}, signal ${String(recorded.signal)}): ${(recorded.stderr || recorded.stdout || 'no output').slice(-400)}`);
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

test('rr record/replay: breakpoint, stack, locals and clean exit under real rr', { skip: rrTestSkip(), timeout: 150_000 }, async () => {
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
        // rr may stop at the last task's exit with a synthetic SIGKILL to
        // permit reverse execution. A further forward resume reports exited.
        // Arm both events before continuing, and cancel the losing waiter.
        const controller = new AbortController();
        const terminal = Promise.race([
            session.connection.waitForEvent('exited', 30_000, undefined, false, controller.signal),
            session.connection.waitForEvent('stopped', 30_000, undefined, false, controller.signal),
        ]);
        void terminal.catch(() => undefined);
        let event;
        try {
            await session.continueExecution(threadId, false);
            event = await terminal;
        } finally {
            controller.abort();
        }
        if (event.event === 'stopped') {
            assert.ok(['exception', 'signal'].includes(event.body?.reason),
                `Unexpected stop before rr exit: ${JSON.stringify(event.body)}`);
            const stoppedThread = event.body?.threadId ?? threadId;
            const siginfo = await session.evaluate('$_siginfo.si_signo');
            assert.equal(Number(siginfo.result), 9, 'rr end-of-trace stop must be the synthetic SIGKILL');
            const exit = session.connection.waitForEvent('exited', 30_000);
            void exit.catch(() => undefined);
            await session.continueExecution(stoppedThread, false);
            event = await exit;
        }
        assert.equal(event.body?.exitCode, 0, 'Normal fixture must exit successfully under replay');
    });
});

test('rr record/replay: recorded crash replays to a fresh signal/exception stop', { skip: rrTestSkip(), timeout: 150_000 }, async () => {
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