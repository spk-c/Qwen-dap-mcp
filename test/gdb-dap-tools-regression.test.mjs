import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerGdbDapTools } from '../src/tools/register-gdb-dap-tools.js';

function mockSession() {
  return {
    async attach(configuration) { return { attached: true, target: configuration.target }; },
    snapshot() { return { adapterRunning: true, adapterId: 'gdb' }; }
  };
}

function registeredTools() {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  registerGdbDapTools(server, mockSession());
  return tools;
}

test('F-46: debug_attach_gdb_remote requires exactly one endpoint form at the schema boundary', () => {
  const tool = registeredTools().get('debug_attach_gdb_remote');
  const parse = (args) => tool.meta.inputSchema.safeParse(args);
  assert.equal(parse({ host: 'localhost', port: 1234 }).success, true);
  assert.equal(parse({ target: 'localhost:1234' }).success, true);
  assert.equal(parse({ host: 'localhost', port: 1234, program: 'app.exe' }).success, true);
  assert.equal(parse({}).success, false, 'no endpoint at all must be rejected');
  assert.equal(parse({ host: 'localhost' }).success, false, 'host without port must be rejected');
  assert.equal(parse({ port: 1234 }).success, false, 'port without host must be rejected');
  assert.equal(parse({ host: 'localhost', port: 1234, target: 'localhost:1234' }).success, false, 'both endpoint forms must be rejected');
});

test('F-46: the handler still fails closed on invalid endpoints and connects for loopback host+port', async () => {
  const tool = registeredTools().get('debug_attach_gdb_remote');
  const empty = await tool.handler({});
  assert.equal(empty.isError, true);
  assert.match(empty.content[0].text, /host and port/i);
  const connected = await tool.handler({ host: 'localhost', port: 1234 });
  assert.equal(connected.isError, undefined);
  const payload = JSON.parse(connected.content[0].text);
  assert.equal(payload.endpoint.host, 'localhost');
  assert.equal(payload.endpoint.port, 1234);
  assert.equal(payload.attach.attached, true);
});
