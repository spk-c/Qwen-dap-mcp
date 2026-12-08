#!/usr/bin/env node
// End-to-end MCP tool workflow benchmark (roadmap P3.13). In-process server,
// no model in the loop: every measurement is pure bridge latency; model latency
// is added by the MCP client and stays separate. Synthetic workflows use the
// deterministic fake DAP adapter; the dump workflow uses the real lldb-dap
// adapter against the real synthetic-crash minidump.
//
// Usage:
//   node benchmark/workflow-e2e.mjs [--repeats N] [--out report.json]
//        [--baseline report.json] [--fail-on-regression] [--skip-dump]
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from '../src/server.js';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--repeats') options.repeats = Number(args[++i]);
    else if (arg === '--out') options.out = args[++i];
    else if (arg === '--baseline') options.baseline = args[++i];
    else if (arg === '--fail-on-regression') options.failOnRegression = true;
    else if (arg === '--skip-dump') options.skipDump = true;
}
const repeats = Math.max(1, Number.isSafeInteger(options.repeats) ? options.repeats : 3);

process.env.QWEN_DAP_MCP_TOOLSET = 'full';
process.env.QWEN_DAP_MCP_HOL_GUARD = '0';

const fakeAdapter = resolve(repoRoot, 'fixtures/fake-dap-adapter.mjs');
const dumpPath = resolve(repoRoot, 'integration/bin/synthetic-crash.dmp');
const dumpProgram = resolve(repoRoot, 'integration/bin/windows-minidump.exe');
const lldbDapPath = process.env.NATIVE_DAP_PATH ?? 'C:\\Program Files\\LLVM\\bin\\lldb-dap.exe';
const dumpAvailable = !options.skipDump && existsSync(dumpPath) && existsSync(dumpProgram) && existsSync(lldbDapPath);

function gitSha() {
    try {
        return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    }
    catch {
        return null;
    }
}

const requestCtx = () => ({ mcpReq: {} });
const payloadBytes = (result) => Buffer.byteLength(JSON.stringify(result.structuredContent ?? result.content ?? result));
const isSuccess = (result) => !result.isError;
const isAborted = (result) => result.isError === true && /cancel|abort|timeout/i.test(JSON.stringify(result.content ?? []));

async function callTool(tools, name, toolArgs) {
    return tools[name].executor(toolArgs, requestCtx());
}

async function withServer(action) {
    const server = createServer();
    try {
        return await action(server._registeredTools);
    }
    finally {
        await server.close();
    }
}

// Runs one cold workflow chain: steps are invoked in order; the step marked
// `evidence` anchors the time-to-first-evidence measurement.
async function runColdChain(name, adapterKind, steps) {
    const calls = [];
    let toolCalls = 0;
    let errors = 0;
    let aborted = 0;
    let bytes = 0;
    let firstEvidenceMs = null;
    let lastResult = null;
    const chainStart = performance.now();
    for (const step of steps) {
        const t0 = performance.now();
        const result = await step.invoke();
        const elapsedMs = performance.now() - t0;
        toolCalls++;
        bytes += payloadBytes(result);
        if (result.isError) errors++;
        if (isAborted(result)) aborted++;
        // Time-to-first-evidence: workflow start until the first evidence call
        // completes, not just the call's own duration.
        if (step.evidence && firstEvidenceMs === null && isSuccess(result)) firstEvidenceMs = performance.now() - chainStart;
        lastResult = result;
        calls.push({ label: step.label, ms: Number(elapsedMs.toFixed(1)), isError: result.isError ?? false });
    }
    return {
        workflow: name,
        adapter: adapterKind,
        toolCalls,
        total_ms: Number((performance.now() - chainStart).toFixed(1)),
        time_to_first_evidence_ms: firstEvidenceMs === null ? null : Number(firstEvidenceMs.toFixed(1)),
        payload_bytes: bytes,
        error_count: errors,
        abort_count: aborted,
        calls,
        lastResult,
    };
}

function warmRun(name, adapterKind, result, ms) {
    return {
        workflow: name,
        adapter: adapterKind,
        toolCalls: 1,
        total_ms: Number(ms.toFixed(1)),
        time_to_first_evidence_ms: Number(ms.toFixed(1)),
        payload_bytes: payloadBytes(result),
        error_count: result.isError ? 1 : 0,
        abort_count: isAborted(result) ? 1 : 0,
        calls: [],
    };
}

const startSteps = (tools) => [
    { label: 'debug_start', invoke: () => callTool(tools, 'debug_start', { adapterCommand: process.execPath, adapterArgs: [fakeAdapter], adapterId: 'fake' }) },
    { label: 'debug_launch', invoke: () => callTool(tools, 'debug_launch', { configuration: { program: 'fake-program' } }) },
];

// Synthetic crash workflow: fake adapter launch, then the high-level crash
// diagnosis on the stopped session; the warm repeat re-runs the diagnosis.
async function crashRepeat() {
    return withServer(async (tools) => {
        const cold = await runColdChain('crash', 'synthetic', [
            ...startSteps(tools),
            { label: 'debug_this_crash', evidence: true, invoke: () => callTool(tools, 'debug_this_crash', { mode: 'current' }) },
        ]);
        const warmT0 = performance.now();
        const warmResult = await callTool(tools, 'debug_this_crash', { mode: 'current' });
        const warmMs = performance.now() - warmT0;
        const success = isSuccess(cold.lastResult)
            && Boolean(cold.lastResult.structuredContent?.diagnosis)
            && (cold.lastResult.structuredContent?.snapshot?.stack?.length ?? 0) > 0
            && isSuccess(warmResult);
        return { cold, warm: warmRun('crash', 'synthetic', warmResult, warmMs), success };
    });
}

// Synthetic hang workflow: fake adapter launch, then all-thread hang triage.
async function hangRepeat() {
    return withServer(async (tools) => {
        const cold = await runColdChain('hang', 'synthetic', [
            ...startSteps(tools),
            { label: 'debug_this_hang', evidence: true, invoke: () => callTool(tools, 'debug_this_hang', { mode: 'current', observeMs: 250 }) },
        ]);
        const warmT0 = performance.now();
        const warmResult = await callTool(tools, 'debug_this_hang', { mode: 'current', observeMs: 250 });
        const warmMs = performance.now() - warmT0;
        const success = isSuccess(cold.lastResult)
            && Boolean(cold.lastResult.structuredContent?.diagnosis)
            && Boolean(cold.lastResult.structuredContent?.evidence)
            && isSuccess(warmResult);
        return { cold, warm: warmRun('hang', 'synthetic', warmResult, warmMs), success };
    });
}

// Synthetic differential workflow: two fake sessions compared semantically.
async function compareRepeat() {
    return withServer(async (tools) => {
        const snapshot = { stackLevels: 8, maxVariablesPerScope: 20, includeDisassembly: false, includeModules: true, includeExceptionInfo: true };
        const cold = await runColdChain('compare', 'synthetic', [
            ...startSteps(tools),
            { label: 'debug_sessions(create)', invoke: () => callTool(tools, 'debug_sessions', { action: 'create', sessionId: 'cmp' }) },
            { label: 'debug_start(cmp)', invoke: () => callTool(tools, 'debug_start', { adapterCommand: process.execPath, adapterArgs: [fakeAdapter], adapterId: 'fake', sessionId: 'cmp' }) },
            { label: 'debug_launch(cmp)', invoke: () => callTool(tools, 'debug_launch', { configuration: { program: 'fake-program' }, sessionId: 'cmp' }) },
            { label: 'debug_compare_runs', evidence: true, invoke: () => callTool(tools, 'debug_compare_runs', { baselineSessionId: 'default', candidateSessionId: 'cmp', snapshot }) },
        ]);
        const warmT0 = performance.now();
        const warmResult = await callTool(tools, 'debug_compare_runs', { baselineSessionId: 'default', candidateSessionId: 'cmp', snapshot });
        const warmMs = performance.now() - warmT0;
        const success = isSuccess(cold.lastResult)
            && Boolean(cold.lastResult.structuredContent?.diff)
            && isSuccess(warmResult);
        return { cold, warm: warmRun('compare', 'synthetic', warmResult, warmMs), success };
    });
}

// Real-adapter dump workflow: lldb-dap opens the real synthetic minidump.
async function dumpRepeat() {
    return withServer(async (tools) => {
        const dumpArgs = {
            mode: 'dump', dumpAdapter: 'lldb-dap', adapterPath: lldbDapPath,
            dumpPath, program: dumpProgram,
            stackLevels: 10, includeDisassembly: false, includeModules: false, requestTimeoutMs: 25000,
        };
        const cold = await runColdChain('dump', 'real', [
            { label: 'debug_this_crash(dump)', evidence: true, invoke: () => callTool(tools, 'debug_this_crash', dumpArgs) },
        ]);
        const warmT0 = performance.now();
        const warmResult = await callTool(tools, 'debug_this_crash', dumpArgs);
        const warmMs = performance.now() - warmT0;
        const text = JSON.stringify(cold.lastResult.structuredContent ?? {});
        const success = isSuccess(cold.lastResult)
            && cold.lastResult.structuredContent?.dump?.readOnlyTarget === true
            && /crash_marker/.test(text)
            && isSuccess(warmResult);
        return { cold, warm: warmRun('dump', 'real', warmResult, warmMs), success };
    });
}

function median(values) {
    const sorted = values.filter((value) => typeof value === 'number').sort((a, b) => a - b);
    if (sorted.length === 0) return null;
    return Number(sorted[Math.floor(sorted.length / 2)].toFixed(1));
}

function summarize(workflow, adapterKind, runs) {
    return {
        workflow,
        adapter: adapterKind,
        repeats: runs.length,
        success_rate: Number((runs.filter((r) => r.success).length / runs.length).toFixed(3)),
        cold: {
            total_ms_median: median(runs.map((r) => r.cold.total_ms)),
            time_to_first_evidence_ms_median: median(runs.map((r) => r.cold.time_to_first_evidence_ms)),
            payload_bytes_median: median(runs.map((r) => r.cold.payload_bytes)),
            tool_calls: runs[0]?.cold.toolCalls ?? null,
            error_total: runs.reduce((sum, r) => sum + r.cold.error_count + r.cold.abort_count, 0),
        },
        warm: {
            total_ms_median: median(runs.map((r) => r.warm.total_ms)),
            payload_bytes_median: median(runs.map((r) => r.warm.payload_bytes)),
            error_total: runs.reduce((sum, r) => sum + r.warm.error_count + r.warm.abort_count, 0),
        },
        runs: runs.map(({ cold, warm, success }) => ({ cold, warm, success })),
    };
}

const crashRuns = [];
const hangRuns = [];
const compareRuns = [];
const dumpRuns = [];
for (let i = 0; i < repeats; i++) {
    crashRuns.push(await crashRepeat());
    hangRuns.push(await hangRepeat());
    compareRuns.push(await compareRepeat());
    if (dumpAvailable) dumpRuns.push(await dumpRepeat());
}

const workflows = [
    summarize('crash', 'synthetic', crashRuns),
    summarize('hang', 'synthetic', hangRuns),
    summarize('compare', 'synthetic', compareRuns),
];
if (dumpAvailable) {
    workflows.push(summarize('dump', 'real', dumpRuns));
}
else {
    workflows.push({ workflow: 'dump', adapter: 'real', skipped: true, reason: 'synthetic-crash.dmp, windows-minidump.exe or lldb-dap.exe missing' });
}

const report = {
    kind: 'end-to-end MCP tool workflows (in-process; bridge latency only, no model in the loop)',
    generated_at: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    git_sha: gitSha(),
    repeats,
    latency_note: 'Model latency stays separate: these are server-side tool latencies; MCP clients add model time (see authenticated-client-e2e.yml).',
    adapter_note: 'crash/hang/compare use the deterministic fake DAP adapter (synthetic); dump uses real lldb-dap + the real synthetic-crash minidump.',
    workflows,
};

if (options.baseline) {
    const baseline = JSON.parse(readFileSync(resolve(options.baseline), 'utf8'));
    const regressions = [];
    for (const current of workflows) {
        const previous = baseline.workflows?.find((w) => w.workflow === current.workflow);
        if (!previous || previous.skipped || current.skipped) continue;
        const before = previous.cold?.total_ms_median;
        const after = current.cold?.total_ms_median;
        if (before && after && after / before > 1.1) {
            regressions.push({ workflow: current.workflow, metric: 'cold_total_ms_median', baseline: before, current: after, ratio: Number((after / before).toFixed(4)) });
        }
        if (current.success_rate < previous.success_rate) {
            regressions.push({ workflow: current.workflow, metric: 'success_rate', baseline: previous.success_rate, current: current.success_rate });
        }
    }
    report.comparison = { baseline_sha: baseline.git_sha ?? null, regressions };
}

const json = JSON.stringify(report, null, 2) + '\n';
if (options.out) {
    mkdirSync(dirname(resolve(options.out)), { recursive: true });
    writeFileSync(resolve(options.out), json);
}
process.stdout.write(json);

if (options.failOnRegression && report.comparison?.regressions?.length) {
    process.exitCode = 1;
}