import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { DapSession } from '../src/dap/session.js';
import { buildCrashReport } from '../src/tools/advanced-runtime.js';
import { AGENT_OUTPUT_SCHEMAS } from '../src/tools/agent-output.js';
import { nullPointerWindows } from '../fixtures/diagnostic-ground-truth.mjs';

const memoryAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter-memory.mjs', import.meta.url));
const disassembleAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter-disassemble.mjs', import.meta.url));

async function withFixtureSession(adapter, fn) {
    const session = new DapSession();
    try {
        await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: 5000 });
        await session.launch({ program: 'fake-debuggee' });
        await fn(session);
    }
    finally {
        await session.disconnect(false);
    }
}

const SYMBOL_HEALTH = {
    status: 'good',
    summary: 'symbols complete',
    stack: { totalFrames: 1, namedFrames: 1, sourceMappedFrames: 1, topFrameNamed: true, topFrameSourceMapped: true },
    modules: { collected: false, totalModules: 0, withExplicitStatus: 0, symbolsAvailable: 0, symbolsMissing: 0, symbolsUnknown: 0 },
    limitations: [],
};

function crashReportInputs() {
    const snapshot = {
        ...nullPointerWindows(),
        thread: { id: 1, name: 'main' },
        stack: [{ id: 1, name: 'Widget::draw', line: 42, column: 9, source: { path: 'C:/proj/widget.cpp', name: 'widget.cpp' } }],
        symbolHealth: { ...SYMBOL_HEALTH },
    };
    const recentAdapterStderr = Array.from({ length: 100 }, (_, index) =>
        index === 99 ? 'ERROR: AddressSanitizer: heap-use-after-free on address 0x603' : `stderr-${index}`);
    const recentEvents = Array.from({ length: 100 }, (_, index) => ({
        seq: index + 1,
        receivedAt: '2026-12-08T00:00:00.000Z',
        event: 'output',
        body: { output: `out-${index}` },
    }));
    return { snapshot, status: { recentEvents, recentAdapterStderr } };
}

test('readMemory enforces the deterministic 1 MiB byte bound', { timeout: 15000 }, async () => {
    await withFixtureSession(memoryAdapter, async (session) => {
        for (const count of [0, -8, 1.5, 1048577]) {
            await assert.rejects(
                () => session.readMemory('0x0', count),
                /count must be a safe integer between 1 and 1048576/
            );
        }
        await assert.rejects(
            () => session.readMemory('0x0', 8, -2147483648),
            /offset must be a safe integer between -2147483647 and 2147483647/
        );
        // Positive control: the maximum accepted count passes through to the adapter.
        const memory = await session.readMemory('0x0', 1048576);
        assert.equal(memory.data, '41424344');
    });
});

test('disassemble enforces the deterministic 10k instruction bound', { timeout: 15000 }, async () => {
    await withFixtureSession(disassembleAdapter, async (session) => {
        for (const instructionCount of [0, -1, 1.5, 10001]) {
            await assert.rejects(
                () => session.disassemble('0x1000', instructionCount),
                /instructionCount must be a safe integer between 1 and 10000/
            );
        }
        await assert.rejects(
            () => session.disassemble('0x1000', 8, -2147483648),
            /instructionOffset must be a safe integer between -2147483647 and 2147483647/
        );
        // Positive control: the maximum accepted count passes through to the adapter.
        const instructions = await session.disassemble('0x1000', 10000);
        assert.equal(instructions.length, 10000);
    });
});

test('identical fixtures produce deterministic, schema-compatible snapshot bytes', { timeout: 20000 }, async () => {
    let first;
    let second;
    await withFixtureSession(memoryAdapter, async (session) => {
        first = await session.runtimeSnapshot();
    });
    await withFixtureSession(memoryAdapter, async (session) => {
        second = await session.runtimeSnapshot();
    });
    const firstJson = JSON.stringify(first);
    const secondJson = JSON.stringify(second);
    assert.ok(firstJson.length > 0, 'the fixture snapshot must carry evidence');
    assert.equal(secondJson, firstJson, 'two runs of the same fixture must serialize identically');
    assert.equal(Buffer.byteLength(secondJson), Buffer.byteLength(firstJson));
    // The registered tool schema stays compatible with the emitted snapshot.
    const parsed = AGENT_OUTPUT_SCHEMAS.debug_snapshot.parse(first);
    assert.equal(parsed.frame.name, 'mock-main');
});

test('the crash report output tail is bounded, deterministic and keeps decisive evidence', () => {
    const { snapshot, status } = crashReportInputs();
    const report = buildCrashReport(snapshot, status);
    const repeat = buildCrashReport(crashReportInputs().snapshot, crashReportInputs().status);
    assert.equal(report.outputTail.length, 60, 'the tail keeps exactly 30 stderr + 30 output lines');
    assert.equal(report.outputTail[0], 'stderr-70', 'the oldest retained line is stderr index 70');
    assert.match(report.outputTail[29], /AddressSanitizer/,
        'the newest stderr line (the ASan evidence inside the window) survives');
    assert.equal(report.outputTail[30], 'out-70', 'output evidence follows the stderr slice');
    assert.equal(report.outputTail[59], 'out-99', 'the newest output line survives');
    assert.ok(!report.outputTail.includes('stderr-69'), 'older evidence is dropped at the bound');
    // Decisive evidence is not silently removed: the sanitizer line inside the
    // retained window still produces sanitizer correlation.
    assert.ok(report.sanitizer.some((finding) => finding.sanitizer === 'asan'),
        'the ASan line inside the bounded tail must stay visible to the sanitizer parser');
    assert.equal(report.fingerprint, repeat.fingerprint, 'the fingerprint is stable across identical inputs');
    assert.equal(JSON.stringify(report), JSON.stringify(repeat), 'identical inputs serialize identically');
    assert.ok(report.hypotheses.length > 0, 'the ground-truth null-pointer fixture must yield a hypothesis');
});