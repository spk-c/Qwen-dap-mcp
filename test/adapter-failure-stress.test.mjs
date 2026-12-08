import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {DapConnection} from '../src/dap/connection.js';

const adapter = fileURLToPath(new URL('../fixtures/fault-injection-dap-adapter.mjs', import.meta.url));
const makeConnection = () => new DapConnection({requestPolicy: () => ({allow: true})});

async function launch(connection, mode, id = 'fixture') {
  await connection.start({
    command: process.execPath,
    args: [adapter],
    env: {QWEN_TEST_DAP_MODE: mode, QWEN_TEST_DAP_ID: id},
  });
}

test('96 concurrent requests through four real DAP subprocesses stay isolated', {timeout: 20000}, async () => {
  const connections = Array.from({length: 4}, makeConnection);
  try {
    await Promise.all(connections.map((connection, i) => launch(connection, 'healthy', String(i))));
    await Promise.all(connections.map(async (connection, i) => {
      const results = await Promise.all(Array.from({length: 24}, (_, marker) =>
        connection.sendRequest('threads', {marker}, 5000)));
      assert.equal(results.length, 24);
      results.forEach((result, marker) => {
        assert.equal(result.success, true);
        assert.equal(result.body.threads[0].name, 'adapter-' + i);
        assert.equal(result.body.marker, marker);
      });
      assert.equal(connection.pending.size, 0);
    }));
  } finally {
    await Promise.allSettled(connections.map(connection => connection.stop()));
  }
});

test('a subprocess crash rejects pending requests and a fresh adapter can restart', {timeout: 15000}, async () => {
  const connection = makeConnection();
  try {
    await launch(connection, 'crash');
    await assert.rejects(connection.sendRequest('threads', {}, 5000), /adapter exited/i);
    assert.equal(connection.pending.size, 0);
    await connection.stop();
    await launch(connection, 'healthy', 'replacement');
    const response = await connection.sendRequest('threads', {marker: 7}, 3000);
    assert.equal(response.body.threads[0].name, 'adapter-replacement');
    assert.equal(response.body.marker, 7);
  } finally {
    await connection.stop();
  }
});

test('a hung real adapter times out without leaking a pending request or blocking restart', {timeout: 15000}, async () => {
  const connection = makeConnection();
  try {
    await launch(connection, 'timeout');
    await assert.rejects(connection.sendRequest('threads', {}, 90), /timed out/i);
    assert.equal(connection.pending.size, 0);
    await connection.stop();
    await launch(connection, 'healthy');
    const response = await connection.sendRequest('threads', {marker: 8}, 3000);
    assert.equal(response.body.marker, 8);
  } finally {
    await connection.stop();
  }
});

test('a degraded adapter fails the request, not the entire transport', {timeout: 15000}, async () => {
  const connection = makeConnection();
  try {
    await launch(connection, 'degraded');
    await assert.rejects(connection.sendRequest('threads', {}, 3000), /simulated adapter failure/);
    assert.equal(connection.pending.size, 0);
    const response = await connection.sendRequest('initialize', {}, 3000);
    assert.equal(response.success, true);
  } finally {
    await connection.stop();
  }
});

test('100 seeded adapter lifecycles stay reproducible and keep resources bounded', {timeout: 150000}, async () => {
  // P2.10: deterministic seed (LCG 1664525/1013904223), 100 controlled
  // start→request→stop cycles over the fault-injection modes, adapter PIDs
  // recorded, peak/mean RSS sampled, open handles and elapsed time bounded.
  let state = 0xC0FFEE;
  const rand = (max) => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state % max; };
  const modes = ['healthy', 'crash', 'timeout', 'degraded', 'malformed'];
  const connection = makeConnection();
  const pids = [];
  const rssSamples = [];
  const counts = { healthy: 0, crash: 0, timeout: 0, degraded: 0, malformed: 0 };
  const baselineHandles = process.getActiveResourcesInfo().length;
  const baselineRss = process.memoryUsage().rss;
  const startedAt = process.hrtime.bigint();
  try {
    for (let i = 0; i < 100; i++) {
      const mode = modes[rand(modes.length)];
      counts[mode]++;
      await connection.start({
        command: process.execPath,
        args: [adapter],
        env: { QWEN_TEST_DAP_MODE: mode, QWEN_TEST_DAP_ID: String(i) },
      });
      pids.push(connection.pid);
      if (mode === 'healthy') {
        const response = await connection.sendRequest('threads', { marker: i }, 3000);
        assert.equal(response.success, true);
        assert.equal(response.body.marker, i);
      } else if (mode === 'crash') {
        await assert.rejects(() => connection.sendRequest('threads', {}, 5000), /adapter exited/i);
      } else if (mode === 'timeout') {
        await assert.rejects(() => connection.sendRequest('threads', {}, 90), /timed out/i);
      } else if (mode === 'degraded') {
        await assert.rejects(() => connection.sendRequest('threads', {}, 3000), /simulated adapter failure/);
      } else {
        await assert.rejects(() => connection.sendRequest('threads', {}, 3000), /Invalid DAP header/);
      }
      assert.equal(connection.pending.size, 0);
      await connection.stop();
      rssSamples.push(process.memoryUsage().rss);
    }
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    assert.ok(pids.every((pid) => Number.isInteger(pid) && pid > 0), 'every lifecycle records its own adapter PID');
    assert.deepEqual(counts, { healthy: 18, crash: 28, timeout: 15, degraded: 18, malformed: 21 }, 'the seeded mode sequence is reproducible');
    const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const first20 = mean(rssSamples.slice(0, 20));
    const last20 = mean(rssSamples.slice(-20));
    assert.ok(last20 - first20 < 16 * 1024 * 1024, `RSS must not grow across the loop (first20=${first20}, last20=${last20})`);
    assert.ok(process.memoryUsage().rss - baselineRss < 64 * 1024 * 1024, 'final RSS stays near the baseline');
    assert.ok(process.getActiveResourcesInfo().length <= baselineHandles + 4, 'adapter pipes and handles are released');
    assert.ok(elapsedMs < 140000, `no hang: the loop finished in ${elapsedMs}ms`);
  } finally {
    await connection.stop();
  }
});

test('malformed data from a real adapter fails closed and clears pending requests', {timeout: 15000}, async () => {
  const connection = makeConnection();
  const failures = [];
  connection.on('adapterError', error => failures.push(error.message));
  try {
    await launch(connection, 'malformed');
    await assert.rejects(connection.sendRequest('threads', {}, 3000), /Invalid DAP header/);
    assert.equal(connection.pending.size, 0);
    assert.ok(failures.some(message => /Invalid DAP header/.test(message)));
  } finally {
    await connection.stop();
  }
});
