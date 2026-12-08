import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { resolveSecurityProfile, securityProfileDefaults, securityProfileSnapshot } from '../src/security-profile.js';
import { resolveToolsetMode, toolsetAllows, filterToolRegistrar, annotateToolRegistrar, AGENT_TOOL_NAMES, FORENSICS_TOOL_NAMES } from '../src/toolset.js';
import { resolveDapPolicyMode } from '../src/dap/request-policy.js';
import { resolveGdbDapRemoteEndpoint } from '../src/adapters/gdb-dap.js';
import { DapConnection } from '../src/dap/connection.js';
import { GuardedDapSession } from '../src/dap/guarded-session.js';
import { DapSessionRegistry } from '../src/dap/session-registry.js';
import { registerChildDebugTools } from '../src/tools/child-debug.js';

const adapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));

test('P1.09: profiles map to toolset and DAP-policy defaults; explicit overrides stay independent', () => {
  assert.equal(resolveSecurityProfile('inspect'), 'inspect');
  assert.equal(resolveSecurityProfile('read-only'), 'inspect');
  assert.equal(resolveSecurityProfile('local'), 'local-debug');
  assert.equal(resolveSecurityProfile('full'), 'advanced');
  assert.deepEqual(securityProfileDefaults('inspect'), {
    toolset: 'agent',
    dapPolicy: 'inspect-only',
    description: securityProfileDefaults('inspect').description
  });
  assert.equal(securityProfileDefaults('local-debug').dapPolicy, 'standard');
  assert.equal(securityProfileDefaults('advanced').toolset, 'forensics');
  assert.equal(securityProfileDefaults('advanced').dapPolicy, 'standard');
  const snapshot = securityProfileSnapshot({
    QWEN_DAP_MCP_PROFILE: 'inspect',
    QWEN_DAP_MCP_TOOLSET: 'full',
    QWEN_DAP_MCP_DAP_POLICY: 'standard'
  });
  assert.equal(snapshot.profile, 'inspect');
  assert.equal(snapshot.defaults.dapPolicy, 'inspect-only');
  assert.equal(snapshot.overrides.toolset, 'full');
  assert.equal(snapshot.overrides.dapPolicy, 'standard');
  assert.match(snapshot.note, /override/i);
});

test('P1.09: toolset and policy resolution honor env values and fail safe', () => {
  const toolsetDefault = process.env.QWEN_DAP_MCP_TOOLSET;
  const profileDefault = process.env.QWEN_DAP_MCP_PROFILE;
  try {
    delete process.env.QWEN_DAP_MCP_TOOLSET;
    delete process.env.QWEN_DAP_MCP_PROFILE;
    assert.equal(resolveToolsetMode(undefined), 'agent');
    assert.equal(resolveToolsetMode(''), 'agent');
    assert.equal(resolveToolsetMode(' FORENSICS '), 'forensics');
    assert.equal(resolveToolsetMode('nonsense'), 'agent', 'invalid toolsets fall back to the safe agent surface');
    assert.equal(resolveToolsetMode('full'), 'full');
    assert.equal(resolveDapPolicyMode(undefined), 'standard');
    assert.equal(resolveDapPolicyMode(' READ-ONLY '), 'inspect-only');
    assert.throws(() => resolveDapPolicyMode('permissive'), /Unsupported QWEN_DAP_MCP_DAP_POLICY/);
    process.env.QWEN_DAP_MCP_PROFILE = 'inspect';
    assert.equal(resolveToolsetMode(undefined), 'agent', 'inspect profile defaults to the agent toolset');
    assert.equal(resolveDapPolicyMode(undefined), 'inspect-only');
    process.env.QWEN_DAP_MCP_PROFILE = 'advanced';
    assert.equal(resolveToolsetMode(undefined), 'forensics');
    assert.throws(() => resolveSecurityProfile('nope'), /Unsupported QWEN_DAP_MCP_PROFILE/);
  }
  finally {
    if (toolsetDefault === undefined) delete process.env.QWEN_DAP_MCP_TOOLSET;
    else process.env.QWEN_DAP_MCP_TOOLSET = toolsetDefault;
    if (profileDefault === undefined) delete process.env.QWEN_DAP_MCP_PROFILE;
    else process.env.QWEN_DAP_MCP_PROFILE = profileDefault;
  }
});

test('P1.09: toolset membership grows monotonically agent subset forensics subset full', () => {
  for (const name of AGENT_TOOL_NAMES) {
    assert.equal(toolsetAllows('agent', name), true, name);
    assert.equal(toolsetAllows('forensics', name), true, name);
    assert.equal(toolsetAllows('full', name), true, name);
  }
  for (const name of FORENSICS_TOOL_NAMES) {
    if (!AGENT_TOOL_NAMES.has(name)) {
      assert.equal(toolsetAllows('agent', name), false, name);
      assert.equal(toolsetAllows('forensics', name), true, name);
      assert.equal(toolsetAllows('full', name), true, name);
    }
  }
  for (const mode of ['agent', 'forensics']) {
    assert.equal(toolsetAllows(mode, 'debug_set_breakpoints'), false);
    assert.equal(toolsetAllows(mode, 'debug_evaluate'), false);
  }
  assert.equal(toolsetAllows('full', 'debug_set_breakpoints'), true);
  assert.equal(toolsetAllows('full', 'debug_start'), true);
});

test('P1.09: filterToolRegistrar exposes exactly the allowed tool names', () => {
  const allTools = [...new Set([...AGENT_TOOL_NAMES, ...FORENSICS_TOOL_NAMES, 'debug_set_breakpoints', 'debug_start', 'debug_evaluate'])];
  const registeredAgent = new Map();
  const agentRegistrar = filterToolRegistrar({ registerTool(name) { registeredAgent.set(name, true); } }, 'agent');
  for (const name of allTools) agentRegistrar.registerTool(name, {});
  assert.equal(registeredAgent.has('debug_this_crash'), true);
  assert.equal(registeredAgent.has('debug_open_dump'), true);
  assert.equal(registeredAgent.has('debug_symbol_doctor'), false);
  assert.equal(registeredAgent.has('debug_adopt_child'), false);
  assert.equal(registeredAgent.has('debug_set_breakpoints'), false);
  const registeredForensics = new Map();
  const forensicsRegistrar = filterToolRegistrar({ registerTool(name) { registeredForensics.set(name, true); } }, 'forensics');
  for (const name of allTools) forensicsRegistrar.registerTool(name, {});
  assert.equal(registeredForensics.has('debug_symbol_doctor'), true);
  assert.equal(registeredForensics.has('debug_adopt_child'), true);
  assert.equal(registeredForensics.has('debug_set_breakpoints'), false);
  const registeredFull = new Map();
  const fullRegistrar = filterToolRegistrar({ registerTool(name) { registeredFull.set(name, true); } }, 'full');
  for (const name of allTools) fullRegistrar.registerTool(name, {});
  assert.equal(registeredFull.size, allTools.length);
});

test('P1.09: annotateToolRegistrar applies behavior annotations unless explicit ones exist', () => {
  const registered = new Map();
  const registrar = annotateToolRegistrar({ registerTool(name, config) { registered.set(name, config); return {}; } });
  registrar.registerTool('debug_disconnect', {});
  assert.equal(registered.get('debug_disconnect').annotations.destructiveHint, true);
  registrar.registerTool('debug_compare_runs', {});
  assert.equal(registered.get('debug_compare_runs').annotations.readOnlyHint, true);
  registrar.registerTool('debug_launch', {});
  assert.equal(registered.get('debug_launch').annotations.readOnlyHint, false);
  assert.equal(registered.get('debug_launch').annotations.destructiveHint, true);
  registrar.registerTool('debug_evaluate', {});
  assert.equal(registered.get('debug_evaluate').annotations.destructiveHint, true);
  registrar.registerTool('debug_threads', { annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } });
  assert.equal(registered.get('debug_threads').annotations.readOnlyHint, false, 'explicit annotations win over defaults');
  registrar.registerTool('debug_unknown_tool', {});
  assert.equal(registered.get('debug_unknown_tool').annotations, undefined);
});

test('P1.09: child adoption fails closed without an explicit opt-in token', async () => {
  const key = 'QWEN_DAP_MCP_CHILD_DEBUG';
  const original = process.env[key];
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  const parentSession = { connection: { recentReverseRequests: [] } };
  const registry = new DapSessionRegistry({ maxSessions: 4 });
  registerChildDebugTools(server, parentSession, registry);
  try {
    delete process.env[key];
    const disabled = await tools.get('debug_adopt_child').handler({ requestIndex: 0, adapter: 'codelldb', requestTimeoutMs: 30000 });
    assert.equal(disabled.isError, true);
    assert.match(disabled.content[0].text, /Child adoption is disabled/);
    for (const token of ['0', 'false', 'no', 'off', '', 'maybe']) {
      process.env[key] = token;
      const result = await tools.get('debug_adopt_child').handler({ requestIndex: 0, adapter: 'codelldb', requestTimeoutMs: 30000 });
      assert.equal(result.isError, true, JSON.stringify(token));
      assert.match(result.content[0].text, /Child adoption is disabled/);
    }
    for (const token of ['1', 'true', 'YES', ' on ']) {
      process.env[key] = token;
      const result = await tools.get('debug_adopt_child').handler({ requestIndex: 0, adapter: 'codelldb', requestTimeoutMs: 30000 });
      assert.equal(result.isError, true, JSON.stringify(token));
      assert.match(result.content[0].text, /No captured startDebugging request/, 'enabled token reaches the capture check');
    }
  }
  finally {
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  }
});

test('P1.09: startDebugging reverse requests are captured and rejected fail-closed', () => {
  const conn = new DapConnection();
  const sent = [];
  conn.child = { exitCode: null, signalCode: null, stdin: { writableNeedDrain: false, write: (msg) => { sent.push(msg); return true; } } };
  const body = JSON.stringify({ seq: 7, type: 'request', command: 'startDebugging', arguments: { configuration: { request: 'launch', program: 'child' } } });
  conn.onStdout(Buffer.from(`Content-Length: ${Buffer.byteLength(body, 'utf8')}\r\n\r\n${body}`, 'utf8'));
  assert.equal(conn.recentReverseRequests.length, 1);
  assert.equal(conn.recentReverseRequests[0].command, 'startDebugging');
  assert.equal(sent.length, 1);
  const response = JSON.parse(sent[0].toString('utf8').split('\r\n\r\n')[1]);
  assert.equal(response.type, 'response');
  assert.equal(response.request_seq, 7);
  assert.equal(response.success, false);
  assert.match(response.message, /not supported/);
});

test('P1.09: the remote allowlist matches exact hosts only, never suffixes', () => {
  const env = { QWEN_DAP_MCP_REMOTE_DEBUG_HOSTS: 'debug.internal' };
  assert.equal(resolveGdbDapRemoteEndpoint({ host: 'debug.internal', port: 4444, policyEnv: env }).loopback, false);
  assert.throws(() => resolveGdbDapRemoteEndpoint({ host: 'evil-debug.internal', port: 4444, policyEnv: env }), /not allowed/);
  assert.throws(() => resolveGdbDapRemoteEndpoint({ host: 'sub.debug.internal', port: 4444, policyEnv: env }), /not allowed/);
  assert.throws(() => resolveGdbDapRemoteEndpoint({ host: 'debug.internal.evil', port: 4444, policyEnv: env }), /not allowed/);
  assert.equal(resolveGdbDapRemoteEndpoint({ host: 'localhost', port: 1234, policyEnv: {} }).loopback, true);
});

test('P1.09: denied inspect-only actions never reach the fake adapter', { timeout: 15000 }, async () => {
  const session = new GuardedDapSession({
    dapPolicyMode: 'inspect-only',
    holGuardEvaluator: { enabled: false, evaluate: async () => ({ allow: true }) }
  });
  try {
    await session.start({ command: process.execPath, args: [adapter], adapterId: 'lldb', requestTimeoutMs: 5000 });
    await assert.rejects(session.launch({ program: 'native-test' }), /blocked by policy/);
    for (const command of ['evaluate', 'writeMemory', 'continue', 'setBreakpoints', 'setDataBreakpoints', 'stepBack']) {
      await assert.rejects(session.connection.sendRequest(command, {}), /blocked by policy/, command);
    }
    assert.equal(session.connection.pending.size, 0, 'no denied request stays queued');
    const threads = await session.connection.sendRequest('threads', {});
    assert.deepEqual(threads.body?.threads, [{ id: 1, name: 'mock-thread' }], 'inspection commands still reach the adapter');
  }
  finally {
    await session.reset();
    assert.equal(session.connection.isRunning, false);
  }
});
