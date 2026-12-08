#!/usr/bin/env node
// Bridge-side hotspot profiling (roadmap P3.14): per-call costs of the DAP
// evidence paths with the deterministic fake adapter, so bridge CPU is
// separated from adapter process latency. Pure symbol assessment is measured
// directly because the fake adapter does not advertise supportsModulesRequest.
//
// Usage: node benchmark/hotspots.mjs [iterations]
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { DapSession } from '../src/dap/session.js';
import { assessSymbolHealth } from '../src/dap/symbol-health.js';

const iterations = Number(process.argv[2] ?? 200);
if (!Number.isSafeInteger(iterations) || iterations < 10 || iterations > 10000) {
    throw Error('Iterations must be 10..10000');
}

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));
const session = new DapSession();
await session.start({ command: process.execPath, args: [adapter], adapterId: 'fake', requestTimeoutMs: 5000 });
await session.launch({ program: 'fake-program' });

async function measure(label, fn) {
    const samples = [];
    for (let i = 0; i < iterations; i++) {
        const t0 = performance.now();
        await fn();
        samples.push(performance.now() - t0);
    }
    samples.sort((a, b) => a - b);
    const pick = (q) => Number(samples[Math.min(samples.length - 1, Math.ceil(samples.length * q) - 1)].toFixed(3));
    return { path: label, iterations, p50_ms: pick(0.5), p95_ms: pick(0.95), max_ms: Number(samples.at(-1).toFixed(3)) };
}

// Warmup for every path before measuring.
await session.runtimeSnapshot();
await session.runtimeSnapshot({ includeModules: true });
await session.threads();
await session.stackTrace(1, 0, 12);

const results = [];
results.push(await measure('threads()', () => session.threads()));
results.push(await measure('stackTrace(levels=12)', () => session.stackTrace(1, 0, 12)));
results.push(await measure('runtimeSnapshot(default)', () => session.runtimeSnapshot()));
results.push(await measure('runtimeSnapshot(includeModules)', () => session.runtimeSnapshot({ includeModules: true })));

await session.disconnect(false);

// Symbol probing is a pure function; measure the assessment cost directly.
const stack = Array.from({ length: 12 }, (_, index) => ({
    id: index + 1,
    name: index === 0 ? 'Widget::draw' : `frame-${index}`,
    line: 40 + index,
    column: 9,
    instructionPointerReference: '0x7ff6ab1' + index,
    source: index < 6 ? { path: `C:/proj/file-${index}.cpp`, name: `file-${index}.cpp` } : undefined,
}));
const modules = Array.from({ length: 50 }, (_, index) => ({
    id: index + 1,
    name: index === 0 ? 'app.exe' : `lib-${index}.dll`,
    path: index === 0 ? 'C:/proj/app.exe' : `C:/Windows/System32/lib-${index}.dll`,
    isUserProvided: index === 0,
    symbolStatus: index % 3 === 0 ? 'ok' : 'missing',
}));
results.push(await measure('assessSymbolHealth(pure, 12 frames x 50 modules)', () => assessSymbolHealth(stack, modules)));

const report = {
    kind: 'bridge-side hotspot profiling (fake adapter; bridge cost per call)',
    node: process.version,
    platform: process.platform,
    iterations,
    results,
};
process.stdout.write(JSON.stringify(report, null, 2) + '\n');