import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,chmodSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {discoverRr, buildRrReplayPlan, recordWithRr} from '../src/adapters/rr.js';
import {ManagedRrReplay} from '../src/adapters/rr-replay.js';

function ownedFixture(callback) {
  const root = mkdtempSync(join(tmpdir(), 'qwen-rr-owned-'));
  const rr = join(root, 'fake-rr');
  const program = join(root, 'owned-program');
  const trace = join(root, 'trace');
  const script = [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "rr version 5.9.0"; exit 0; fi',
    'if [ "$1" = "record" ]; then echo "fixture recording completed"; exit 0; fi',
    'if [ "$1" = "replay" ]; then echo "Waiting for GDB connection" >&2; while :; do sleep 1; done; fi',
    'exit 9',
  ].join('\n') + '\n';
  writeFileSync(rr, script, {mode:0o700});
  chmodSync(rr, 0o700);
  writeFileSync(program, 'fixture only - never executed');
  mkdirSync(trace);
  return Promise.resolve().then(() => callback({root, rr, program, trace}))
    .finally(() => rmSync(root, {recursive:true, force:true}));
}

test('rr discovery and loopback replay plan use only an owned, explicitly selected executable',
  {skip: process.platform !== 'linux'}, async () => {
  await ownedFixture(({rr, trace}) => {
    const discovered = discoverRr({explicitPath:rr});
    assert.equal(discovered.source, 'explicit');
    assert.equal(discovered.command, resolve(rr));
    assert.match(discovered.version, /rr version 5\.9/);
    const plan = buildRrReplayPlan({rrPath:rr, traceDir:trace, port:27182});
    assert.deepEqual(plan.args, ['replay', '-s', '27182', resolve(trace)]);
    assert.deepEqual(plan.gdbRemote, {host:'127.0.0.1',port:27182,target:'127.0.0.1:27182'});
    for (const port of [0,65536,1.5,NaN,'2222']) {
      assert.throws(() => buildRrReplayPlan({rrPath:rr,traceDir:trace,port}), /port must be an integer/);
    }
  });
});

test('rr record validates timeouts and does not overwrite an existing evidence directory',
  {skip: process.platform !== 'linux'}, async () => {
  await ownedFixture(({root,rr,program,trace}) => {
    assert.throws(() => recordWithRr({rrPath:rr,program,timeoutMs:999}), /timeoutMs/);
    assert.throws(() => recordWithRr({rrPath:rr,program,traceDir:trace}), /already exists/);
    const fresh = join(root, 'new-trace');
    const result = recordWithRr({rrPath:rr,program,traceDir:fresh,args:['--fixture-mode']});
    assert.equal(result.success, true);
    assert.equal(result.requestedTraceDir, resolve(fresh));
    assert.equal(result.commandIdentity.shell, false);
    assert.deepEqual(result.commandIdentity.args,
      ['record','-o',resolve(fresh),resolve(program),'--fixture-mode']);
    assert.match(result.stdout, /fixture recording completed/);
  });
});

function slowReadyFixture(callback) {
  const root = mkdtempSync(join(tmpdir(), 'qwen-rr-slow-'));
  const rr = join(root, 'fake-rr');
  const trace = join(root, 'trace');
  const script = [
    '#!/bin/sh',
    'if [ "$1" = "--version" ]; then echo "rr version 5.9.0"; exit 0; fi',
    'if [ "$1" = "replay" ]; then sleep 0.9; echo "Waiting for GDB connection" >&2; while :; do sleep 1; done; fi',
    'exit 9',
  ].join('\n') + '\n';
  writeFileSync(rr, script, {mode:0o700});
  chmodSync(rr, 0o700);
  mkdirSync(trace);
  return Promise.resolve().then(() => callback({root, rr, trace}))
    .finally(() => rmSync(root, {recursive:true, force:true}));
}

test('managed replay readiness waits for the configured timeout instead of a fixed 750 ms ceiling',
  {skip: process.platform !== 'linux',timeout:15000}, async () => {
  await slowReadyFixture(async ({rr,trace}) => {
    const managed = new ManagedRrReplay();
    try {
      const started = await managed.start({rrPath:rr,traceDir:trace,port:28362,readyTimeoutMs:1500});
      assert.equal(started.running,true);
      assert.equal(started.readyConfirmed,true,
        'the readiness pattern was observed, so the status may confirm it (N-2)');
      assert.ok(started.stderrTail.some(line=>/Waiting for GDB/.test(line)),
        'a slow adapter must not be reported ready before it can actually listen');
    } finally {
      const stopped = await managed.stop();
      assert.equal(stopped.running,false);
    }
  });
});

test('managed replay readiness stays bounded by readyTimeoutMs when the adapter stays silent',
  {skip: process.platform !== 'linux',timeout:15000}, async () => {
  await slowReadyFixture(async ({rr,trace}) => {
    const managed = new ManagedRrReplay();
    try {
      const started = await managed.start({rrPath:rr,traceDir:trace,port:28363,readyTimeoutMs:250});
      assert.equal(started.running,true);
      assert.equal(started.readyConfirmed,false,
        'a silent adapter times out unconfirmed and must say so (N-2)');
      assert.deepEqual(started.stderrTail,[],'the configured timeout bounds the wait, it is not the removed 750 ms ceiling');
    } finally {
      const stopped = await managed.stop();
      assert.equal(stopped.running,false);
    }
  });
});

test('managed replay reports real process readiness and terminates owned fixture cleanly',
  {skip: process.platform !== 'linux',timeout:15000}, async () => {
  await ownedFixture(async ({rr,trace}) => {
    const managed = new ManagedRrReplay();
    try {
      const started = await managed.start({rrPath:rr,traceDir:trace,port:28361,readyTimeoutMs:1500});
      assert.equal(started.running,true);
      assert.equal(started.port,28361);
      assert.ok(started.pid > 0);
      assert.ok(started.stderrTail.some(line=>/Waiting for GDB/.test(line)));
    } finally {
      const stopped = await managed.stop();
      assert.equal(stopped.running,false);
    }
  });
});

test('rr version probe reports a non-empty reason when the executable fails silently',
  {skip: process.platform !== 'linux'}, async () => {
  await ownedFixture(({root}) => {
    const silentFail = join(root, 'silent-fail');
    writeFileSync(silentFail, '#!/bin/sh\nexit 1\n', {mode:0o700});
    chmodSync(silentFail, 0o700);
    const stderrFail = join(root, 'stderr-fail');
    writeFileSync(stderrFail, '#!/bin/sh\necho "probe failure" >&2\nexit 1\n', {mode:0o700});
    chmodSync(stderrFail, 0o700);
    assert.throws(() => discoverRr({explicitPath:silentFail}),
      (error) => /exit 1$/.test(error.message),
      'an empty stderr must not produce a trailing empty reason');
    assert.throws(() => discoverRr({explicitPath:stderrFail}),
      (error) => /probe failure/.test(error.message));
  });
});

test('rr version probe tolerates a version line above the old 64 KiB cap',
  {skip: process.platform !== 'linux'}, async () => {
  await ownedFixture(({root}) => {
    const bigVersion = join(root, 'big-version');
    writeFileSync(bigVersion, [
      '#!/bin/sh',
      'if [ "$1" = "--version" ]; then',
      "  printf 'rr version 5.9.0 '",
      "  head -c 102400 /dev/zero | tr '\\0' 'x'",
      "  printf '\\n'",
      '  exit 0',
      'fi',
      'exit 9',
    ].join('\n') + '\n', {mode:0o700});
    chmodSync(bigVersion, 0o700);
    const discovered = discoverRr({explicitPath:bigVersion});
    assert.match(discovered.version, /^rr version 5\.9/);
    assert.ok(discovered.version.length <= 300);
  });
});

test('managed replay stop resolves only after the owned process is actually gone',
  {skip: process.platform !== 'linux',timeout:20000}, async () => {
  await ownedFixture(async ({root,trace}) => {
    const stubborn = join(root, 'stubborn-rr');
    writeFileSync(stubborn, [
      '#!/bin/sh',
      'if [ "$1" = "--version" ]; then echo "rr version 5.9.0"; exit 0; fi',
      'if [ "$1" = "replay" ]; then',
      "  trap '' TERM",
      '  echo "Waiting for GDB connection" >&2',
      '  while :; do sleep 0.05; done',
      'fi',
      'exit 9',
    ].join('\n') + '\n', {mode:0o700});
    chmodSync(stubborn, 0o700);
    const managed = new ManagedRrReplay();
    let pid;
    try {
      const started = await managed.start({rrPath:stubborn,traceDir:trace,port:28364,readyTimeoutMs:2000});
      pid = started.pid;
      assert.equal(started.running,true);
      const stoppedAt = Date.now();
      const stopped = await managed.stop();
      assert.equal(stopped.running,false);
      assert.ok(Date.now() - stoppedAt >= 1400,
        'the SIGTERM grace must be honored before escalating to SIGKILL');
    } finally {
      await managed.stop();
    }
    assert.throws(() => process.kill(pid, 0), {code:'ESRCH'},
      'stop() must resolve only after the owned replay process is actually gone');
  });
});
