import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerChildDebugTools } from '../src/tools/child-debug.js';
import { DapSessionRegistry } from '../src/dap/session-registry.js';

function registeredTools() {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  const parentSession = { connection: { recentReverseRequests: [] } };
  const registry = new DapSessionRegistry({ maxSessions: 4 });
  registerChildDebugTools(server, parentSession, registry);
  return tools;
}

test('F-43: debug_adopt_child rejects child session IDs that violate the registry pattern', () => {
  const tool = registeredTools().get('debug_adopt_child');
  const base = { requestIndex: 0, adapter: 'codelldb', requestTimeoutMs: 30000 };
  assert.equal(tool.meta.inputSchema.safeParse({ ...base }).success, true, 'omitting childSessionId stays valid');
  for (const id of ['child-1', 'child.session_2', 'A9']) {
    assert.equal(tool.meta.inputSchema.safeParse({ ...base, childSessionId: id }).success, true, id);
  }
  for (const id of ['bad id', '.bad', '-bad', '_bad', '../etc/passwd', 'bad\nid', 'a'.repeat(65)]) {
    assert.equal(tool.meta.inputSchema.safeParse({ ...base, childSessionId: id }).success, false, JSON.stringify(id));
  }
});

test('F-43: the child session ID schema matches the registry pattern exactly', () => {
  const tool = registeredTools().get('debug_adopt_child');
  const registry = new DapSessionRegistry({ maxSessions: 8 });
  const base = { requestIndex: 0, adapter: 'codelldb', requestTimeoutMs: 30000 };
  for (const id of ['session-1', 'x.y-z_9', 'Z'.repeat(64)]) {
    assert.equal(tool.meta.inputSchema.safeParse({ ...base, childSessionId: id }).success, true, id);
    assert.doesNotThrow(() => registry.create(id), id);
  }
  for (const id of ['a'.repeat(65), '.lead', ' ']) {
    assert.equal(tool.meta.inputSchema.safeParse({ ...base, childSessionId: id }).success, false, JSON.stringify(id));
    assert.throws(() => registry.create(id), /Invalid DAP session ID/, JSON.stringify(id));
  }
});
