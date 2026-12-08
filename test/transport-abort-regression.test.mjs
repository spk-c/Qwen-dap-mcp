import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { DapConnection } from '../src/dap/connection.js';
import { runWithDapOperationContext } from '../src/dap/operation-context.js';

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));

const unhandledRejections = [];
process.on('unhandledRejection', (reason) => unhandledRejections.push(reason));

function frame(value) {
  const body = Buffer.from(JSON.stringify(value), 'utf8');
  return Buffer.concat([Buffer.from('Content-Length: ' + body.length + '\r\n\r\n', 'ascii'), body]);
}

function writableMockChild() {
  const writes = [];
  return {
    writes,
    child: {
      exitCode: null,
      signalCode: null,
      stdin: {
        writableNeedDrain: false,
        write: (message) => {
          writes.push(message);
          return true;
        }
      }
    }
  };
}

test('P1.10: a duplicate response settles the request exactly once and becomes an orphan', async () => {
  const { child, writes } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  const orphans = [];
  connection.on('orphanResponse', (response) => orphans.push(response));
  let settles = 0;
  const request = connection.sendRequest('threads', {}, 5000).then(
    (response) => { settles += 1; return response; },
    () => { settles += 1; }
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(connection.pending.size, 1);
  connection.onStdout(frame({ seq: 2, type: 'response', request_seq: 1, command: 'threads', success: true, body: { threads: [] } }));
  const first = await request;
  assert.equal(first.body.threads.length, 0);
  connection.onStdout(frame({ seq: 3, type: 'response', request_seq: 1, command: 'threads', success: true, body: { threads: [] } }));
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(settles, 1, 'the duplicate response must not settle the request twice');
  assert.equal(orphans.length, 1);
  assert.equal(connection.pending.size, 0);
  assert.equal(writes.length, 1);
});

test('P1.10: a late response from a retired transport generation is ignored without settling', async () => {
  const { child } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  const orphans = [];
  connection.on('orphanResponse', (response) => orphans.push(response));
  let settled = false;
  const request = connection.sendRequest('threads', {}, 5000).then(
    () => { settled = true; },
    () => { settled = true; }
  );
  connection.transportGeneration += 1;
  connection.onStdout(frame({ seq: 2, type: 'response', request_seq: 1, command: 'threads', success: true, body: {} }));
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(orphans.length, 1);
  assert.equal(connection.pending.size, 0);
  assert.equal(settled, false, 'a retired-generation response must not complete the live request');
  // The orphan branch drops the pending entry, so the original promise stays
  // unsettled by design; in real flows rejectAll settles it on every generation bump.
  void request;
});

test('P1.10: Content-Length is the UTF-8 byte length, not the UTF-16 character count', () => {
  const body = { seq: 1, type: 'event', event: 'output', body: { text: 'grüße 🐈' } };
  const payload = Buffer.from(JSON.stringify(body), 'utf8');
  const correct = Buffer.concat([Buffer.from(`Content-Length: ${payload.length}\r\n\r\n`, 'ascii'), payload]);
  const connection = new DapConnection();
  const events = [];
  connection.on('event:output', (event) => events.push(event));
  assert.doesNotThrow(() => connection.onStdout(correct));
  assert.equal(events.length, 1);
  assert.equal(events[0].body.text, 'grüße 🐈');
  const charCount = JSON.stringify(body).length;
  assert.ok(charCount < payload.length, 'a multi-byte payload must be longer in bytes than in characters');
  const truncated = Buffer.concat([Buffer.from(`Content-Length: ${charCount}\r\n\r\n`, 'ascii'), payload]);
  const broken = new DapConnection();
  const errors = [];
  broken.on('adapterError', (error) => errors.push(error));
  assert.doesNotThrow(() => broken.onStdout(truncated));
  assert.equal(errors.length, 1);
  assert.equal(broken.buffer.length, 0);
});

test('P1.10: event history and reverse request history are bounded and every event is emitted live', () => {
  const { child } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  let tickCount = 0;
  connection.on('event:tick', () => { tickCount += 1; });
  for (let i = 0; i < 250; i += 1) {
    connection.onStdout(frame({ seq: i + 1, type: 'event', event: 'tick', body: { i } }));
  }
  assert.equal(tickCount, 250, 'every event must reach live listeners');
  assert.equal(connection.recentEvents.length, 200, 'event history caps at 200 entries');
  assert.equal(connection.recentEvents[0].body.i, 50, 'the oldest 50 events were dropped');
  assert.equal(connection.recentEvents[199].body.i, 249);
  for (let i = 0; i < 60; i += 1) {
    connection.onStdout(frame({ seq: 1000 + i, type: 'request', command: `step${i}`, arguments: {} }));
  }
  assert.equal(connection.recentReverseRequests.length, 50, 'reverse request history caps at 50 entries');
  assert.equal(connection.recentReverseRequests[0].command, 'step10', 'the oldest 10 reverse requests were dropped');
});

test('P1.10: backpressured stdin refuses another command with exactly one completion', async () => {
  const connection = new DapConnection();
  let writes = 0;
  connection.child = {
    exitCode: null,
    signalCode: null,
    stdin: {
      writableNeedDrain: true,
      write: () => { writes += 1; return true; }
    }
  };
  let settles = 0;
  const request = connection.sendRequest('threads', {}, 5000);
  const tracked = request.then(() => { settles += 1; }, () => { settles += 1; });
  await assert.rejects(request, /backpressured/);
  await tracked;
  assert.equal(settles, 1);
  assert.equal(writes, 0, 'no command is queued into a backpressured pipe');
  assert.equal(connection.pending.size, 0);
});

test('P1.10: an outgoing payload beyond 16 MiB fails without queueing', async () => {
  const { writes, child } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  await assert.rejects(
    connection.sendRequest('readMemory', { data: 'x'.repeat(16 * 1024 * 1024) }, 5000),
    /16 MiB limit/
  );
  assert.equal(writes.length, 0);
  assert.equal(connection.pending.size, 0);
});

test('P1.10: an unterminated header fails closed once it exceeds 64 KiB', async () => {
  const { writes, child } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  const errors = [];
  connection.on('adapterError', (error) => errors.push(error));
  let rejected = false;
  connection.sendRequest('threads', {}, 5000).catch(() => { rejected = true; });
  connection.onStdout(Buffer.alloc(65537, 0x78));
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /header exceeded 65536 bytes without a terminator/);
  assert.equal(connection.buffer.length, 0);
  assert.equal(rejected, true, 'the pending request was rejected by the protocol error');
  assert.equal(connection.pending.size, 0);
  assert.equal(writes.length, 1);
});

test('P1.10: aborting the operation context cancels a pending request exactly once', async () => {
  const { writes, child } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  const controller = new AbortController();
  let settles = 0;
  const request = runWithDapOperationContext({ label: 'abort-test', signal: controller.signal }, () =>
    connection.sendRequest('threads', {}, 5000).finally(() => { settles += 1; })
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(connection.pending.size, 1);
  controller.abort();
  await assert.rejects(request, /cancelled by abort-test/);
  assert.equal(settles, 1);
  assert.equal(connection.pending.size, 0);
  assert.equal(writes.length, 1, 'the cancelled request was still sent before cancellation');
});

test('P1.10: a pre-aborted operation fails without writing to the adapter', async () => {
  const { writes, child } = writableMockChild();
  const connection = new DapConnection();
  connection.child = child;
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    runWithDapOperationContext({ label: 'pre-abort', signal: controller.signal }, () =>
      connection.sendRequest('threads', {}, 5000)
    ),
    /cancelled/
  );
  assert.equal(writes.length, 0);
  assert.equal(connection.pending.size, 0);
});

test('P1.10: a stdout pipe error rejects pending requests without crashing the server', { timeout: 15000 }, async () => {
  const connection = new DapConnection();
  const errors = [];
  connection.on('adapterError', (error) => errors.push(error));
  await connection.start({ command: process.execPath, args: ['-e', 'setTimeout(()=>{},2000)'] });
  const request = connection.sendRequest('threads', {}, 5000);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(connection.pending.size, 1);
  assert.doesNotThrow(() => connection.child.stdout.emit('error', new Error('stdout pipe broke')));
  await assert.rejects(request, /stdout pipe broke/);
  assert.equal(connection.pending.size, 0);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /stdout pipe broke/);
  await connection.stop();
  assert.equal(connection.isRunning, false);
});

test('P1.10: a natural adapter exit rejects pending requests with the exit code', { timeout: 15000 }, async () => {
  const connection = new DapConnection();
  const exits = [];
  connection.on('adapterExit', (info) => exits.push(info));
  // Exit only after the parent sends a request: the test must exercise a
  // pending request, not race the platform-specific spawn-confirm window.
  try {
    await connection.start({ command: process.execPath, args: ['-e', "process.stdin.once('data',()=>process.exit(3));process.stdin.resume()"] });
    const request = connection.sendRequest('threads', {}, 5000);
    assert.equal(connection.pending.size, 1);
    await assert.rejects(request, /exit code 3/);
    assert.equal(connection.pending.size, 0);
    assert.equal(connection.isRunning, false);
    assert.equal(exits.length, 1);
    assert.equal(exits[0].code, 3);
    await assert.rejects(connection.sendRequest('threads', {}), /not running/);
  } finally {
    await connection.stop();
  }
});

test('P1.10: killing the adapter rejects pending requests and retires the transport', { timeout: 15000 }, async () => {
  const connection = new DapConnection();
  const exits = [];
  connection.on('adapterExit', (info) => exits.push(info));
  await connection.start({ command: process.execPath, args: ['-e', 'setTimeout(()=>{},3000)'] });
  const request = connection.sendRequest('threads', {}, 5000);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(connection.pending.size, 1);
  connection.child.kill();
  await assert.rejects(request, /DAP adapter exited/);
  assert.equal(connection.pending.size, 0);
  assert.equal(connection.isRunning, false);
  assert.equal(exits.length, 1, 'the exit event fires exactly once');
  await connection.stop();
  assert.equal(connection.isRunning, false);
});

test('P1.10: a stdin pipe error rejects pending requests and reports one adapter error', { timeout: 15000 }, async () => {
  const connection = new DapConnection();
  const errors = [];
  connection.on('adapterError', (error) => errors.push(error));
  await connection.start({ command: process.execPath, args: ['-e', 'setTimeout(()=>{},2000)'] });
  const request = connection.sendRequest('threads', {}, 5000);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(connection.pending.size, 1);
  assert.doesNotThrow(() => connection.child.stdin.emit('error', new Error('stdin pipe broke')));
  await assert.rejects(request, /stdin pipe broke/);
  assert.equal(connection.pending.size, 0);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /stdin pipe broke/);
  await connection.stop();
  assert.equal(connection.isRunning, false);
});

test('P1.10: a child that destroys its stdin never hangs the transport; the exit event cleans up', { timeout: 15000 }, async () => {
  const connection = new DapConnection();
  // The child destroys its stdin before signalling readiness. On Windows the
  // parent's writes are silently dropped until the process exits, so the exit
  // handler must reject the pending request instead of letting it time out.
  const brokenStdinScript = "process.stdin.destroy();"
    + "const b=JSON.stringify({seq:1,type:'event',event:'ready'});"
    + "process.stdout.write('Content-Length: '+Buffer.byteLength(b)+'\\r\\n\\r\\n'+b);"
    + "setTimeout(()=>process.exit(0),400)";
  await connection.start({ command: process.execPath, args: ['-e', brokenStdinScript] });
  await connection.waitForEvent('ready', 5000);
  await assert.rejects(connection.sendRequest('threads', {}, 5000), /exit code 0/);
  assert.equal(connection.pending.size, 0);
  assert.equal(connection.isRunning, false);
});

test('P1.10: two concurrent adapter connections keep their request and response streams isolated', { timeout: 20000 }, async () => {
  const first = new DapConnection();
  const second = new DapConnection();
  try {
    await first.start({ command: process.execPath, args: [adapter] });
    await second.start({ command: process.execPath, args: [adapter] });
    const [threadsA, stackB] = await Promise.all([
      first.sendRequest('threads', {}, 5000),
      second.sendRequest('stackTrace', {}, 5000)
    ]);
    assert.deepEqual(threadsA.body.threads, [{ id: 1, name: 'mock-thread' }]);
    assert.equal(stackB.body.stackFrames[0].name, 'mock-main');
    const [stackA, threadsB] = await Promise.all([
      first.sendRequest('stackTrace', {}, 5000),
      second.sendRequest('threads', {}, 5000)
    ]);
    assert.equal(stackA.body.stackFrames[0].name, 'mock-main');
    assert.deepEqual(threadsB.body.threads, [{ id: 1, name: 'mock-thread' }]);
    assert.equal(first.pending.size, 0);
    assert.equal(second.pending.size, 0);
  }
  finally {
    await Promise.all([first.stop(), second.stop()]);
    assert.equal(first.isRunning, false);
    assert.equal(second.isRunning, false);
  }
});

test('P1.10: no unhandled rejection leaked during the transport tests', () => {
  assert.deepEqual(unhandledRejections, [], 'every request and event completion was handled exactly once');
});
