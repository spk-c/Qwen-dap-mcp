// N-1/F-49 regression: a spawn error after `this.child` was assigned must not
// leave a zombie child behind that blocks the next start() with "already running".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ManagedRrReplay } from '../src/adapters/rr-replay.js';

function spawnFailFixture(callback) {
  const root = mkdtempSync(join(tmpdir(), 'qwen-rr-spawnfail-'));
  const vanishing = join(root, 'rr-vanishes');
  const good = join(root, 'rr-good');
  const trace = join(root, 'trace');
  // The vanishing fixture passes the --version probe and deletes itself, so the
  // replay spawn deterministically fails with ENOENT after discovery succeeded.
  const vanishingScript = [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "rr version 5.9.0"; rm -f "$0"; exit 0; fi',
    'exit 9',
  ].join('\n') + '\n';
  writeFileSync(vanishing, vanishingScript, { mode: 0o700 });
  chmodSync(vanishing, 0o700);
  const goodScript = [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "rr version 5.9.0"; exit 0; fi',
    'if [ "$1" = "replay" ]; then echo "Waiting for GDB connection" >&2; while :; do sleep 1; done; fi',
    'exit 9',
  ].join('\n') + '\n';
  writeFileSync(good, goodScript, { mode: 0o700 });
  chmodSync(good, 0o700);
  mkdirSync(trace);
  return Promise.resolve().then(() => callback({ root, vanishing, good, trace }))
    .finally(() => rmSync(root, { recursive: true, force: true }));
}

test('the spawn-error zombie state is the only thing that blocks the next start (N-1/F-49, cross-platform)',
  async () => {
  const managed = new ManagedRrReplay();
  // Simulate the state a spawn error leaves without the fix: a child that
  // never exited (exitCode/signalCode stay null on ENOENT/EACCES, no exit event).
  managed.child = { exitCode: null, signalCode: null, pid: 4242 };
  await assert.rejects(() => managed.start({ traceDir: process.cwd(), port: 29103 }),
    /already running/,
    'an unexited child blocks the next start');
  // The fix clears this.child in the spawn error handler, so the guard passes
  // and the next start fails only on the (platform-dependent) rr discovery.
  managed.child = undefined;
  await assert.rejects(() => managed.start({ traceDir: process.cwd(), port: 29104 }),
    (error) => !/already running/.test(error.message),
    'a cleared child must not trigger the already-running guard');
});

test('a failed rr replay spawn clears the child so the next start recovers (N-1/F-49)',
  { skip: process.platform !== 'linux', timeout: 20000 }, async () => {
  await spawnFailFixture(async ({ vanishing, good, trace }) => {
    const managed = new ManagedRrReplay();
    try {
      await assert.rejects(
        () => managed.start({ rrPath: vanishing, traceDir: trace, port: 29101 }),
        /Failed to start rr replay/,
        'the vanished executable must surface as a spawn failure');
      // Without the fix the zombie guard answers "already running" even though
      // no process exists; with the fix this second start fully succeeds.
      const started = await managed.start({ rrPath: good, traceDir: trace, port: 29102 });
      assert.equal(started.running, true);
      assert.equal(started.readyConfirmed, true);
      assert.ok(started.pid > 0);
    } finally {
      const stopped = await managed.stop();
      assert.equal(stopped.running, false);
    }
  });
});