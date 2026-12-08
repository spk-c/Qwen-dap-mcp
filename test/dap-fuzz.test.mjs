import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DapConnection} from '../src/dap/connection.js';

function framed(message) {
  const payload = Buffer.from(JSON.stringify(message),'utf8');
  return Buffer.concat([Buffer.from('Content-Length: '+payload.length+'\r\n\r\n','ascii'),payload]);
}
function randomGenerator() {
  let state = 0x1234ABCD;
  return (max) => {state=(Math.imul(state,1664525)+1013904223)>>>0;return state%max;};
}
test('DAP framing withstands deterministic fragmented Unicode and coalesced events', () => {
  const rand=randomGenerator();
  for(let iteration=0;iteration<125;iteration++) {
    const events=[];const errors=[];
    const conn=new DapConnection();
    conn.on('event:stopped',msg=>events.push(msg));
    conn.on('adapterError',err=>errors.push(err));
    const payload={seq:1,type:'event',event:'stopped',body:{reason:'breakpoint',value:'🐈'.repeat(rand(50))+'x'.repeat(rand(900))}};
    const data=Buffer.concat([framed(payload),framed({...payload,seq:2})]);
    for(let i=0;i<data.length;) {
      const width=1+rand(48);conn.onStdout(data.subarray(i,i+width));i+=width;
    }
    assert.equal(errors.length,0,'Transport error at iteration '+iteration);
    assert.equal(events.length,2,'Dropped event at iteration '+iteration);
    assert.equal(conn.buffer.length,0);
  }
});
test('seeded header corruption fails closed without unbounded buffer growth', () => {
  // P2.10: deterministic seed, 100 single-byte corruptions inside the header
  // region; the connection either parses, splits or rejects — never throws
  // out of the stdout handler and never retains more than it was fed.
  const rand = randomGenerator();
  let totalErrors = 0;
  for (let iteration = 0; iteration < 100; iteration++) {
    const payload = { seq: 1, type: 'event', event: 'output', body: { text: 'x'.repeat(200 + rand(400)) } };
    const data = framed(payload);
    const corrupted = Buffer.from(data);
    const headerEnd = corrupted.indexOf('\r\n\r\n') + 4;
    corrupted[rand(headerEnd)] = 48 + rand(10);
    const conn = new DapConnection();
    const errors = [];
    conn.on('adapterError', err => errors.push(err));
    assert.doesNotThrow(() => conn.onStdout(corrupted), 'iteration ' + iteration);
    totalErrors += errors.length;
    assert.ok(conn.buffer.length <= corrupted.length, 'the buffer never exceeds the fed data');
    assert.ok(conn.buffer.length < 65536 + 1024, 'the buffer stays bounded');
    assert.ok(errors.length <= 2, 'at most one split plus one reject per feed');
  }
  assert.ok(totalErrors >= 1, 'seeded corruption actually triggers fail-closed parsing');
});

test('a truncated frame completes exactly when the remaining bytes arrive', () => {
  // P2.10: abort/resume contract — a half frame stays buffered, the second
  // half completes the message without duplication or loss.
  const conn = new DapConnection();
  const events = [];
  conn.on('event:stopped', msg => events.push(msg));
  const payload = { seq: 1, type: 'event', event: 'stopped', body: { reason: 'breakpoint' } };
  const data = framed(payload);
  const half = Math.floor(data.length / 2);
  conn.onStdout(data.subarray(0, half));
  assert.equal(events.length, 0, 'the truncated half emits nothing');
  assert.equal(conn.buffer.length, half, 'the partial frame stays buffered');
  conn.onStdout(data.subarray(half));
  assert.equal(events.length, 1, 'the completed frame emits exactly once');
  assert.equal(conn.buffer.length, 0, 'no residue after completion');
});

test('DAP parser rejects malformed Content-Length headers without retaining buffered data', () => {
  for(const header of ['Content-Length: abc\r\n\r\n','Content-Length: 1\r\nContent-Length: 1\r\n\r\n','Content-Length: 99999999999\r\n\r\n']) {
    const conn=new DapConnection();
    const errors=[];conn.on('adapterError',err=>errors.push(err));
    assert.doesNotThrow(()=>conn.onStdout(Buffer.from(header,'ascii')));
    assert.equal(errors.length,1);
    assert.equal(conn.buffer.length,0);
  }
});
