import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {DapSession} from '../src/dap/session.js';
import {runWithDapOperationContext} from '../src/dap/operation-context.js';

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs',import.meta.url));

async function startedSession() {
  const session = new DapSession();
  await session.start({command:process.execPath,args:[adapter],adapterId:'lldb',requestTimeoutMs:5000});
  await session.launch({program:'fake-debuggee'});
  // Consume the entry stop event so later stop waits can only end via deadline or abort.
  await session.connection.waitForEvent('stopped',5000,undefined,true);
  return session;
}

test('thread stop wait is clamped to the operation deadline instead of the raw timeout', {timeout:15000}, async () => {
  const session = await startedSession();
  try {
    const started = Date.now();
    await assert.rejects(
      runWithDapOperationContext({label:'bounded-stop-wait', timeoutMs:150}, async () => {
        const wait = session.createThreadStopWait(1, 5000);
        void wait.promise.catch(() => undefined);
        return wait.promise;
      }),
      (error) => /cancelled by bounded-stop-wait|after 1\d\d ms/.test(String(error?.message ?? error)),
    );
    assert.ok(Date.now() - started < 3000, 'wait must end near the 150 ms deadline, not at the raw 5000 ms');
  } finally {
    await session.disconnect(false);
  }
});

test('thread stop wait rejects when the operation signal aborts early', {timeout:15000}, async () => {
  const session = await startedSession();
  try {
    const controller = new AbortController();
    await assert.rejects(
      runWithDapOperationContext({label:'abortable-stop-wait', signal:controller.signal}, async () => {
        const wait = session.createThreadStopWait(1, 5000);
        void wait.promise.catch(() => undefined);
        setTimeout(() => controller.abort(), 50);
        return wait.promise;
      }),
      /cancelled by abortable-stop-wait/,
    );
  } finally {
    await session.disconnect(false);
  }
});

test('thread stop wait fails fast inside an already aborted operation context', {timeout:15000}, async () => {
  const session = await startedSession();
  try {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      runWithDapOperationContext({label:'aborted-stop-wait', signal:controller.signal}, async () => {
        return session.createThreadStopWait(1, 5000).promise;
      }),
      /cancelled/,
    );
  } finally {
    await session.disconnect(false);
  }
});