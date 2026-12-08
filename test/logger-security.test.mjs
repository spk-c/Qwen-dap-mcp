import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../src/logger.js';

test('structured logger redacts nested credentials and bearer headers', () => {
  const entries = [];
  const log = createLogger({level:'debug',sink:(line)=>entries.push(JSON.parse(line))});
  const nested = {apiKey:'abc-key-123',authorization:'Bearer another-secret',ok:'debugger connected'};
  const cyc = {note:'password=hunter2'};cyc.self=cyc;
  const error = new Error('request failed: token=topsecret');
  log.warn('Authorization: Bearer live-secret', {password:'secret-123',nested,items:[cyc],error});
  assert.equal(entries.length,1);
  const record = entries[0];
  const raw = JSON.stringify(record);
  for(const secret of ['secret-123','abc-key-123','another-secret','hunter2','topsecret','live-secret'])
    assert.ok(!raw.includes(secret),'Sensitive log value leaked: '+secret);
  assert.equal(record.fields.password,'[REDACTED]');
  assert.equal(record.fields.nested.apiKey,'[REDACTED]');
  assert.equal(record.fields.nested.ok,'debugger connected');
  assert.equal(record.fields.items[0].self,'[Circular]');
  assert.match(raw,/\[REDACTED\]/);
});

test('F-21: JWTs, URL userinfo and session/jwt keys are redacted in values, keys and messages', () => {
  const entries = [];
  const log = createLogger({level:'debug',sink:(line)=>entries.push(JSON.parse(line))});
  const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
  log.info('login complete', {
    jwt,
    session: 'sess-abc-123',
    sessionId: 'sid-999',
    url: 'https://user:pass@example.com/debug',
    inline: 'session=inline-secret-42',
    message: `token ${jwt} issued`,
  });
  const record = entries[0];
  const raw = JSON.stringify(record);
  for (const secret of ['eyJhbGciOiJIUzI1NiJ9', 'sess-abc-123', 'sid-999', 'user:pass@', 'inline-secret-42'])
    assert.ok(!raw.includes(secret), 'Sensitive log value leaked: ' + secret);
  assert.ok(raw.includes('https://***@example.com/debug'));
  assert.equal(record.fields.jwt, '[REDACTED]');
  assert.equal(record.fields.session, '[REDACTED]');
  assert.equal(record.fields.sessionId, '[REDACTED]');
  assert.equal(record.fields.inline, 'session=[REDACTED]');
  assert.equal(record.fields.message, 'token [REDACTED] issued');
});

test('F-21: bearer and userinfo in nested error causes stay redacted', () => {
  const entries = [];
  const log = createLogger({level:'debug',sink:(line)=>entries.push(JSON.parse(line))});
  const cause = new Error('connect https://admin:s3cr3t@db.local:5432 failed');
  cause.cause = new Error('retry Bearer nested-secret-token');
  log.error('handshake failed', { error: cause });
  const raw = JSON.stringify(entries[0]);
  assert.ok(!raw.includes('admin:s3cr3t@'));
  assert.ok(!raw.includes('nested-secret-token'));
  assert.ok(raw.includes('https://***@db.local:5432'));
});

test('F-22: an invalid configured level warns once and falls back to info', () => {
  const entries = [];
  const log = createLogger({level:'verbose',sink:(line)=>entries.push(JSON.parse(line))});
  assert.equal(log.level, 'info');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].level, 'warn');
  assert.match(entries[0].message, /unrecognized log level/i);
  assert.equal(entries[0].fields.provided, 'verbose');
  assert.equal(entries[0].fields.fallback, 'info');
  entries.length = 0;
  log.info('after fallback', { still: 'structured' });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].level, 'info');
  assert.equal(entries[0].fields.still, 'structured');
});

test('F-22: invalid QWEN_DAP_LOG_LEVEL is reported, valid levels stay silent', () => {
  const entries = [];
  const previous = process.env.QWEN_DAP_LOG_LEVEL;
  process.env.QWEN_DAP_LOG_LEVEL = 'loud';
  try {
    const log = createLogger({sink:(line)=>entries.push(JSON.parse(line))});
    assert.equal(log.level, 'info');
    assert.equal(entries.length, 1);
    assert.equal(entries[0].level, 'warn');
    assert.equal(entries[0].fields.provided, 'loud');
  } finally {
    if (previous === undefined) delete process.env.QWEN_DAP_LOG_LEVEL;
    else process.env.QWEN_DAP_LOG_LEVEL = previous;
  }
  const quiet = [];
  assert.equal(createLogger({level:'silent',sink:(line)=>quiet.push(line)}).level, 'silent');
  assert.equal(quiet.length, 0);
});
