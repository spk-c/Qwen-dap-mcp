import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chmodSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DapConnection} from '../src/dap/connection.js';
import {DapError} from '../src/dap/errors.js';

// P3.04 — actionable spawn diagnostics: a missing adapter, a non-executable
// file (wrong architecture / bad exe format) and a missing execute bit must
// all surface as DapError with a concrete hint, never as a raw errno.
const fakeAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));
const makeConnection = () => new DapConnection({requestPolicy: () => ({allow: true})});

test('a missing adapter command fails with an actionable DapError (ENOENT)', {timeout: 15000}, async () => {
  const connection = makeConnection();
  try {
    await assert.rejects(
      () => connection.start({command: 'qwen-dap-mcp-definitely-missing-adapter'}),
      (error) => {
        assert.ok(error instanceof DapError, `spawn failure must be DapError, got ${String(error)}`);
        assert.match(error.message, /Failed to start DAP adapter/);
        assert.match(error.message, /not found|ENOENT/i);
        return true;
      });
  } finally {
    await connection.stop();
  }
  // The failed start must not block a subsequent healthy start.
  await connection.start({command: process.execPath, args: [fakeAdapter]});
  const response = await connection.sendRequest('threads', {}, 3000);
  assert.equal(response.success, true);
  await connection.stop();
});

test('a non-executable file fails with an executable-format hint (EFTYPE/ENOEXEC)', {timeout: 15000}, async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-spawn-error-'));
  const notExe = join(root, 'not-an-executable.txt');
  writeFileSync(notExe, 'plain text, never a DAP adapter');
  // POSIX checks permissions before the executable format: without the exec
  // bit the spawn fails with EACCES (a permissions hint) and never reaches
  // ENOEXEC. Setting the bit on POSIX makes the failure the format error this
  // test targets; Windows raises EFTYPE regardless of the bit.
  if (process.platform !== 'win32') chmodSync(notExe, 0o755);
  const connection = makeConnection();
  try {
    await assert.rejects(
      () => connection.start({command: notExe}),
      (error) => {
        assert.ok(error instanceof DapError, `bad-format spawn must be DapError, got ${String(error)}`);
        assert.match(error.message, /Failed to start DAP adapter/);
        assert.match(error.message, /not a valid executable|wrong architecture/i);
        return true;
      });
  } finally {
    rmSync(root, {recursive: true, force: true});
    await connection.stop();
  }
});

// P3.15 — a .mjs adapter path is spawned through process.execPath instead of
// directly: Windows raises EFTYPE for .mjs/.js files and POSIX does not
// guarantee the executable bit. The fixture proves the full DAP handshake.
test('a JavaScript adapter file runs through the current Node runtime', {timeout: 15000}, async () => {
  const connection = makeConnection();
  try {
    await connection.start({command: fakeAdapter});
    const response = await connection.sendRequest('threads', {}, 3000);
    assert.equal(response.success, true);
    assert.ok(Array.isArray(response.body.threads) && response.body.threads.length >= 1);
  } finally {
    await connection.stop();
  }
});

// n-4 (final review) — a relative adapter path must resolve against the
// spawn cwd, not process.cwd(): otherwise the JavaScript normalization is
// skipped and Windows raises EFTYPE (POSIX: EACCES without the exec bit).
test('a relative JavaScript adapter resolves against the spawn cwd', {timeout: 15000}, async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-spawn-cwd-'));
  writeFileSync(join(root, 'relative-adapter.mjs'), readFileSync(fakeAdapter, 'utf8'));
  const connection = makeConnection();
  try {
    await connection.start({command: 'relative-adapter.mjs', cwd: root});
    const response = await connection.sendRequest('threads', {}, 3000);
    assert.equal(response.success, true);
    assert.ok(Array.isArray(response.body.threads) && response.body.threads.length >= 1);
  } finally {
    await connection.stop();
    rmSync(root, {recursive: true, force: true});
  }
});

test('a file without the execute bit fails with a permissions hint (POSIX EACCES)', {timeout: 15000, skip: process.platform === 'win32'}, async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-spawn-error-'));
  const noExec = join(root, 'adapter-no-exec-bit');
  writeFileSync(noExec, '#!/usr/bin/env node\n');
  chmodSync(noExec, 0o644);
  const connection = makeConnection();
  try {
    await assert.rejects(
      () => connection.start({command: noExec}),
      (error) => {
        assert.ok(error instanceof DapError, `EACCES spawn must be DapError, got ${String(error)}`);
        assert.match(error.message, /not executable|permission/i);
        return true;
      });
  } finally {
    rmSync(root, {recursive: true, force: true});
    await connection.stop();
  }
});

// glibc >= 2.24 posix_spawn returns success even when the exec fails; the
// child then exits 127 within a tick after 'spawn' already fired. start()
// must confirm the child is still alive before resolving, so a silent exec
// failure rejects instead of resolving into a dead transport.
test('a child that exits immediately after spawn fails start with the exit detail', {timeout: 15000}, async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-spawn-confirm-'));
  let command;
  let args;
  if (process.platform === 'win32') {
    command = 'cmd.exe';
    args = ['/c', 'exit 127'];
  }
  else {
    const script = join(root, 'exits-127.sh');
    writeFileSync(script, '#!/bin/sh\nexit 127\n');
    chmodSync(script, 0o755);
    command = script;
  }
  const connection = makeConnection();
  try {
    await assert.rejects(
      () => connection.start({command, ...(args ? {args} : {})}),
      (error) => {
        assert.ok(error instanceof DapError, `early exit must be DapError, got ${String(error)}`);
        assert.match(error.message, /Failed to start DAP adapter/);
        assert.match(error.message, /exited immediately with code 127/);
        return true;
      });
    // The failed start must not block a subsequent healthy start.
    await connection.start({command: process.execPath, args: [fakeAdapter]});
    const response = await connection.sendRequest('threads', {}, 3000);
    assert.equal(response.success, true);
    await connection.stop();
  } finally {
    rmSync(root, {recursive: true, force: true});
    await connection.stop();
  }
});

test('a child that exits with another code during startup reports the exit detail', {timeout: 15000}, async () => {
  const root = mkdtempSync(join(tmpdir(), 'qwen-spawn-confirm-'));
  let command;
  let args;
  if (process.platform === 'win32') {
    command = 'cmd.exe';
    args = ['/c', 'exit 3'];
  }
  else {
    const script = join(root, 'exits-3.sh');
    writeFileSync(script, '#!/bin/sh\nexit 3\n');
    chmodSync(script, 0o755);
    command = script;
  }
  const connection = makeConnection();
  try {
    await assert.rejects(
      () => connection.start({command, ...(args ? {args} : {})}),
      (error) => {
        assert.ok(error instanceof DapError, `early exit must be DapError, got ${String(error)}`);
        assert.match(error.message, /exited during startup \(exit code 3\)/);
        return true;
      });
  } finally {
    rmSync(root, {recursive: true, force: true});
    await connection.stop();
  }
});