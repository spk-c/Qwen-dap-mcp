#!/usr/bin/env node
// Deterministic transport microbenchmark, NOT a real debugger latency claim.
// Roadmap P3.12: warmup, >= 5 repeats, defined frame loads, p50/p95/p99,
// throughput, CPU/RSS and timeout/error rates. Optional baseline comparison
// against an earlier JSON report (same host, same Node, same script).
//
// Usage:
//   node benchmark/dap-transport.mjs [iterations] [--repeats N] [--warmup N]
//        [--out report.json] [--baseline report.json] [--fail-on-regression]
import { performance } from 'node:perf_hooks';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DapConnection } from '../src/dap/connection.js';

const args = process.argv.slice(2);
const positional = [];
const options = {};
for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--repeats') options.repeats = Number(args[++i]);
    else if (arg === '--warmup') options.warmup = Number(args[++i]);
    else if (arg === '--out') options.out = args[++i];
    else if (arg === '--baseline') options.baseline = args[++i];
    else if (arg === '--fail-on-regression') options.failOnRegression = true;
    else positional.push(arg);
}

const iterations = Number(positional[0] ?? 1000);
if (!Number.isSafeInteger(iterations) || iterations < 10 || iterations > 100000) {
    throw Error('Iterations must be 10..100000');
}
const repeats = Math.max(5, Number.isSafeInteger(options.repeats) ? options.repeats : 5);
const warmup = Math.max(10, Number.isSafeInteger(options.warmup) ? options.warmup : 100);
// Per-frame latency budget: a synchronous stdio frame parse must stay under it.
const FRAME_TIMEOUT_BUDGET_MS = 1;

// Defined loads (roadmap P3.12): payload bytes per DAP output event frame.
const LOADS = [
    { name: 'small', payloadBytes: 256 },
    { name: 'medium', payloadBytes: 1024 },
    { name: 'large', payloadBytes: 16384 },
];

function buildFrame(payloadBytes, seq) {
    const msg = { seq, type: 'event', event: 'output', body: { category: 'console', output: 'x'.repeat(payloadBytes) } };
    const payload = Buffer.from(JSON.stringify(msg), 'utf8');
    return Buffer.concat([Buffer.from('Content-Length: ' + payload.length + '\r\n\r\n'), payload]);
}

function percentile(sorted, p) {
    return Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)].toFixed(4));
}

function gitSha() {
    try {
        return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    }
    catch {
        return null;
    }
}

function measureLoad(load) {
    const frame = buildFrame(load.payloadBytes, 1);
    // Warmup: discarded frames prime the JIT and the connection buffers.
    const warmConnection = new DapConnection();
    for (let i = 0; i < warmup; i++) warmConnection.onStdout(frame);

    const runReports = [];
    for (let run = 0; run < repeats; run++) {
        const connection = new DapConnection();
        const latencies = [];
        let errors = 0;
        const cpuStart = process.cpuUsage();
        const rssStart = process.memoryUsage().rss;
        const wallStart = performance.now();
        for (let i = 0; i < iterations; i++) {
            const t0 = performance.now();
            try {
                connection.onStdout(frame);
            }
            catch {
                errors++;
            }
            latencies.push(performance.now() - t0);
        }
        const wallMs = performance.now() - wallStart;
        const cpu = process.cpuUsage(cpuStart);
        const cpuMs = (cpu.user + cpu.system) / 1000;
        const rssEnd = process.memoryUsage().rss;
        latencies.sort((a, b) => a - b);
        const timeoutCount = latencies.filter((value) => value > FRAME_TIMEOUT_BUDGET_MS).length;
        runReports.push({
            run: run + 1,
            frames: iterations,
            p50_ms: percentile(latencies, 0.5),
            p95_ms: percentile(latencies, 0.95),
            p99_ms: percentile(latencies, 0.99),
            frames_per_second: Number((iterations / (wallMs / 1000)).toFixed(1)),
            payload_mb_per_second: Number((iterations * load.payloadBytes / 1048576 / (wallMs / 1000)).toFixed(2)),
            cpu_ms_total: Number(cpuMs.toFixed(2)),
            cpu_ms_per_frame: Number((cpuMs / iterations).toFixed(5)),
            rss_delta_mb: Number(((rssEnd - rssStart) / 1048576).toFixed(2)),
            peak_rss_mb: Number((rssEnd / 1048576).toFixed(1)),
            error_count: errors,
            error_rate: Number((errors / iterations).toFixed(5)),
            timeout_count: timeoutCount,
            timeout_rate: Number((timeoutCount / iterations).toFixed(5)),
        });
    }

    const median = (values) => {
        const sorted = [...values].sort((a, b) => a - b);
        return Number((sorted[Math.floor(sorted.length / 2)]).toFixed(4));
    };
    return {
        load: load.name,
        payload_bytes: load.payloadBytes,
        repeats,
        iterations_per_repeat: iterations,
        warmup_frames: warmup,
        median: {
            p50_ms: median(runReports.map((r) => r.p50_ms)),
            p95_ms: median(runReports.map((r) => r.p95_ms)),
            p99_ms: median(runReports.map((r) => r.p99_ms)),
            frames_per_second: median(runReports.map((r) => r.frames_per_second)),
            payload_mb_per_second: median(runReports.map((r) => r.payload_mb_per_second)),
            cpu_ms_per_frame: median(runReports.map((r) => r.cpu_ms_per_frame)),
            rss_delta_mb: median(runReports.map((r) => r.rss_delta_mb)),
            error_rate: median(runReports.map((r) => r.error_rate)),
            timeout_rate: median(runReports.map((r) => r.timeout_rate)),
        },
        runs: runReports,
    };
}

function compareWithBaseline(baseline, current) {
    const regressions = [];
    const loads = [];
    for (const currentLoad of current.loads) {
        const baselineLoad = baseline.loads.find((l) => l.load === currentLoad.load);
        if (!baselineLoad) continue;
        const metrics = ['p50_ms', 'p95_ms', 'p99_ms', 'frames_per_second', 'cpu_ms_per_frame'];
        const deltas = {};
        for (const metric of metrics) {
            const before = baselineLoad.median[metric];
            const after = currentLoad.median[metric];
            const ratio = before === 0 ? null : Number((after / before).toFixed(4));
            deltas[metric] = { baseline: before, current: after, ratio };
            const higherIsWorse = metric !== 'frames_per_second';
            if (ratio !== null && (higherIsWorse ? ratio > 1.1 : ratio < 0.9)) {
                regressions.push({ load: currentLoad.load, metric, ratio });
            }
        }
        loads.push({ load: currentLoad.load, deltas });
    }
    return { baseline_sha: baseline.git_sha ?? null, regressions, loads };
}

const report = {
    kind: 'synthetic DAP frame parser only',
    generated_at: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    git_sha: gitSha(),
    iterations,
    repeats,
    warmup_frames: warmup,
    frame_timeout_budget_ms: FRAME_TIMEOUT_BUDGET_MS,
    loads: LOADS.map(measureLoad),
};

if (options.baseline) {
    const baseline = JSON.parse(readFileSync(resolve(options.baseline), 'utf8'));
    report.comparison = compareWithBaseline(baseline, report);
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