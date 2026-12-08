import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DapSessionRegistry} from '../src/dap/session-registry.js';

function factory() {
  let next = 0;
  return () => ({
    id: ++next, hits: 0,
    snapshot() { return { id: this.id, hits: this.hits }; },
    record() { this.hits++; return this.id; },
    async disconnect() { this.disconnected = true; },
  });
}

function seededRandom(seed) {
  let state = seed;
  return (max) => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state % max; };
}

test('eight parallel logical DAP sessions remain request-local and clean up', async () => {
  const registry=new DapSessionRegistry({maxSessions:8});
  const ids=['default'];
  for(let i=1;i<8;i++)ids.push(registry.create('s'+i).sessionId);
  assert.throws(()=>registry.create('overflow'),/limit/);
  const result=await Promise.all(ids.map(id=>registry.runWithSession(id,async()=>{
    await Promise.resolve();
    assert.equal(registry.currentSessionId(),id);
    return registry.currentSessionId();
  })));
  assert.deepEqual(result,ids);
  for(const id of ids)assert.equal(registry.activeRequests(id),0);
  await registry.closeAll();
  assert.deepEqual(registry.list().map(x=>x.sessionId),['default']);
});

test('120 sequential in-process session lifecycles stay bounded without retention', {timeout: 60000}, async () => {
  // P2.10: 120 controlled create→request→close lifecycles with deterministic
  // payload variants; RSS sampled per lifecycle, handles and growth bounded.
  const registry = new DapSessionRegistry({ maxSessions: 8, sessionFactory: factory() });
  const rand = seededRandom(0x5EED);
  const baselineHandles = process.getActiveResourcesInfo().length;
  const rssSamples = [];
  let created = 0;
  try {
    for (let i = 0; i < 120; i++) {
      const { sessionId, session } = registry.create('cycle-' + i);
      created++;
      await registry.runWithSession(sessionId, async () => {
        session.record();
        assert.equal(registry.currentSessionId(), sessionId);
        return rand(1000);
      });
      assert.equal(session.hits, 1, 'each lifecycle records exactly one request');
      await registry.close(sessionId, false);
      assert.equal(registry.has(sessionId), false);
      rssSamples.push(process.memoryUsage().rss);
    }
  } finally {
    await registry.closeAll();
  }
  assert.equal(created, 120);
  assert.equal(registry.list().length, 1, 'only the default session remains');
  assert.equal(registry.list()[0].activeRequests, 0);
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const first20 = mean(rssSamples.slice(0, 20));
  const last20 = mean(rssSamples.slice(-20));
  assert.ok(last20 - first20 < 8 * 1024 * 1024, `RSS must not grow across lifecycles (first20=${first20}, last20=${last20})`);
  assert.ok(process.getActiveResourcesInfo().length <= baselineHandles + 2, 'session handles are released');
});

test('seeded churn over a bounded session pool never deadlocks and keeps state consistent', {timeout: 60000}, async () => {
  // P2.10: 240 seeded operations (create/close/request) over a pool of at
  // most 6 sessions — deterministic interleaving, consistent end state.
  const rand = seededRandom(0xBEEF);
  const registry = new DapSessionRegistry({ maxSessions: 8, sessionFactory: factory() });
  const open = new Set();
  let operations = 0;
  try {
    for (let i = 0; i < 240; i++) {
      const choice = rand(10);
      if (choice < 4 && open.size < 6) {
        const id = 'churn-' + i;
        registry.create(id);
        open.add(id);
      } else if (choice < 7 && open.size > 0) {
        const ids = [...open];
        const victim = ids[rand(ids.length)];
        await registry.close(victim, false);
        open.delete(victim);
      } else if (open.size > 0) {
        const ids = [...open];
        const target = ids[rand(ids.length)];
        await registry.runWithSession(target, async () => { await Promise.resolve(); });
      }
      operations++;
      assert.ok(open.size <= 6, 'the pool stays bounded');
    }
  } finally {
    await registry.closeAll();
  }
  assert.equal(operations, 240);
  assert.equal(registry.list().length, 1, 'churn closes every created session');
  assert.equal(registry.list()[0].activeRequests, 0);
});
