import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerDebugTools } from '../src/tools/register-debug-tools.js';
import { registerLldbDapTools } from '../src/tools/register-lldb-dap-tools.js';
import { registerGdbDapTools } from '../src/tools/register-gdb-dap-tools.js';
import { registerRunToStopTool } from '../src/tools/run-to-stop.js';
import { registerHangDiagnosticTool } from '../src/tools/hang-diagnostics.js';
import { registerAgentDiagnosticTools } from '../src/tools/agent-diagnostics.js';

// P1.12 (SEC-1): every MCP tool input array must be bounded so a malformed or
// oversized client payload cannot grow adapter/DAP memory without limit.
// The bounds mirror the established convention: runtime-v2 caps argv at 128.
const ARGV_BOUND = 128;
const GROUP_BOUND = 128;
const LINE_BOUND = 4096;
const INSTRUCTION_BOUND = 1024;

function mockSession() {
  return {
    connection: { recentReverseRequests: [] },
    snapshot() { return { adapterRunning: false }; },
    async launch() { return {}; },
    async attach() { return {}; },
  };
}

function registeredTools(register) {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  register(server, mockSession());
  return tools;
}

function repeat(count, value) {
  return Array.from({ length: count }, () => value);
}

test('SEC-1: argv string arrays are bounded at 128 entries in every tool schema', () => {
  const debugTools = registeredTools(registerDebugTools);
  const lldbTools = registeredTools(registerLldbDapTools);
  const gdbTools = registeredTools(registerGdbDapTools);
  const hangTools = registeredTools(registerHangDiagnosticTool);
  const crashTools = registeredTools(registerAgentDiagnosticTools);

  const cases = [
    ['debug_launch_codelldb', debugTools, { program: 'app', args: repeat(ARGV_BOUND, 'a') }, { program: 'app', args: repeat(ARGV_BOUND + 1, 'a') }],
    ['debug_start', debugTools, { adapterCommand: 'adapter', adapterId: 'lldb', adapterArgs: repeat(ARGV_BOUND, 'a') }, { adapterCommand: 'adapter', adapterId: 'lldb', adapterArgs: repeat(ARGV_BOUND + 1, 'a') }],
    ['debug_launch_lldb_dap', lldbTools, { program: 'app', args: repeat(ARGV_BOUND, 'a') }, { program: 'app', args: repeat(ARGV_BOUND + 1, 'a') }],
    ['debug_launch_gdb', gdbTools, { program: 'app', args: repeat(ARGV_BOUND, 'a') }, { program: 'app', args: repeat(ARGV_BOUND + 1, 'a') }],
    ['debug_this_hang', hangTools, { args: repeat(ARGV_BOUND, 'a') }, { args: repeat(ARGV_BOUND + 1, 'a') }],
    ['debug_this_crash', crashTools, { args: repeat(ARGV_BOUND, 'a') }, { args: repeat(ARGV_BOUND + 1, 'a') }],
  ];
  for (const [name, tools, valid, invalid] of cases) {
    const tool = tools.get(name);
    assert.ok(tool, `${name} must be registered`);
    assert.equal(tool.meta.inputSchema.safeParse(valid).success, true,
      `${name} accepts ${ARGV_BOUND} argv entries`);
    assert.equal(tool.meta.inputSchema.safeParse(invalid).success, false,
      `${name} rejects ${ARGV_BOUND + 1} argv entries`);
  }
});

test('SEC-1: breakpoint group arrays are bounded at 128 groups', () => {
  const debugTools = registeredTools(registerDebugTools);
  const lldbTools = registeredTools(registerLldbDapTools);
  const gdbTools = registeredTools(registerGdbDapTools);
  const runToStopTools = registeredTools(registerRunToStopTool);
  const crashTools = registeredTools(registerAgentDiagnosticTools);

  const group = { source: 'a.c', lines: [1] };
  const cases = [
    ['debug_launch', debugTools, { configuration: {}, breakpoints: repeat(GROUP_BOUND, group) }, { configuration: {}, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_attach', debugTools, { configuration: {}, breakpoints: repeat(GROUP_BOUND, group) }, { configuration: {}, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_launch_codelldb', debugTools, { program: 'app', breakpoints: repeat(GROUP_BOUND, group) }, { program: 'app', breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_attach_codelldb', debugTools, { pid: 1, breakpoints: repeat(GROUP_BOUND, group) }, { pid: 1, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_launch_lldb_dap', lldbTools, { program: 'app', breakpoints: repeat(GROUP_BOUND, group) }, { program: 'app', breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_attach_lldb_dap', lldbTools, { pid: 1, breakpoints: repeat(GROUP_BOUND, group) }, { pid: 1, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_attach_lldb_dap_remote', lldbTools, { host: 'localhost', port: 1234, breakpoints: repeat(GROUP_BOUND, group) }, { host: 'localhost', port: 1234, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_launch_gdb', gdbTools, { program: 'app', breakpoints: repeat(GROUP_BOUND, group) }, { program: 'app', breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_attach_gdb', gdbTools, { pid: 1, breakpoints: repeat(GROUP_BOUND, group) }, { pid: 1, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_attach_gdb_remote', gdbTools, { host: 'localhost', port: 1234, breakpoints: repeat(GROUP_BOUND, group) }, { host: 'localhost', port: 1234, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_run_to_stop', runToStopTools, { configuration: {}, breakpoints: repeat(GROUP_BOUND, group) }, { configuration: {}, breakpoints: repeat(GROUP_BOUND + 1, group) }],
    ['debug_this_crash', crashTools, { breakpoints: repeat(GROUP_BOUND, group) }, { breakpoints: repeat(GROUP_BOUND + 1, group) }],
  ];
  for (const [name, tools, valid, invalid] of cases) {
    const tool = tools.get(name);
    assert.ok(tool, `${name} must be registered`);
    assert.equal(tool.meta.inputSchema.safeParse(valid).success, true,
      `${name} accepts ${GROUP_BOUND} breakpoint groups`);
    assert.equal(tool.meta.inputSchema.safeParse(invalid).success, false,
      `${name} rejects ${GROUP_BOUND + 1} breakpoint groups`);
  }
});

test('SEC-1: breakpoint line arrays are bounded at 4096 line numbers per group', () => {
  const debugTools = registeredTools(registerDebugTools);
  const runToStopTools = registeredTools(registerRunToStopTool);
  const crashTools = registeredTools(registerAgentDiagnosticTools);

  const cases = [
    ['debug_launch', debugTools,
      { configuration: {}, breakpoints: [{ source: 'a.c', lines: repeat(LINE_BOUND, 1) }] },
      { configuration: {}, breakpoints: [{ source: 'a.c', lines: repeat(LINE_BOUND + 1, 1) }] }],
    ['debug_run_to_stop', runToStopTools,
      { configuration: {}, breakpoints: [{ source: 'a.c', lines: repeat(LINE_BOUND, 1) }] },
      { configuration: {}, breakpoints: [{ source: 'a.c', lines: repeat(LINE_BOUND + 1, 1) }] }],
    ['debug_this_crash', crashTools,
      { breakpoints: [{ source: 'a.c', lines: repeat(LINE_BOUND, 1) }] },
      { breakpoints: [{ source: 'a.c', lines: repeat(LINE_BOUND + 1, 1) }] }],
  ];
  for (const [name, tools, valid, invalid] of cases) {
    const tool = tools.get(name);
    assert.ok(tool, `${name} must be registered`);
    assert.equal(tool.meta.inputSchema.safeParse(valid).success, true,
      `${name} accepts ${LINE_BOUND} line numbers in one group`);
    assert.equal(tool.meta.inputSchema.safeParse(invalid).success, false,
      `${name} rejects ${LINE_BOUND + 1} line numbers in one group`);
  }
});

test('SEC-1: advanced breakpoint and exception-filter arrays are bounded', () => {
  const debugTools = registeredTools(registerDebugTools);

  const cases = [
    ['debug_set_source_breakpoints', repeat(128, { line: 1 }), 128,
      repeat(129, { line: 1 }), (v) => ({ source: 'a.c', breakpoints: v })],
    ['debug_set_function_breakpoints', repeat(128, { name: 'main' }), 128,
      repeat(129, { name: 'main' }), (v) => ({ breakpoints: v })],
    ['debug_set_instruction_breakpoints', repeat(INSTRUCTION_BOUND, { instructionReference: '0x1000' }), INSTRUCTION_BOUND,
      repeat(INSTRUCTION_BOUND + 1, { instructionReference: '0x1000' }), (v) => ({ breakpoints: v })],
    ['debug_set_data_breakpoints', repeat(128, { dataId: '0x1' }), 128,
      repeat(129, { dataId: '0x1' }), (v) => ({ breakpoints: v })],
    ['debug_set_exception_breakpoints', repeat(128, 'all'), 128,
      repeat(129, 'all'), (v) => ({ filters: v })],
  ];
  for (const [name, validValue, validCount, invalidValue, wrap] of cases) {
    const tool = debugTools.get(name);
    assert.ok(tool, `${name} must be registered`);
    assert.equal(tool.meta.inputSchema.safeParse(wrap(validValue)).success, true,
      `${name} accepts ${validCount} entries`);
    assert.equal(tool.meta.inputSchema.safeParse(wrap(invalidValue)).success, false,
      `${name} rejects ${validCount + 1} entries`);
  }

  const exceptionTool = debugTools.get('debug_set_exception_breakpoints');
  const filterOption = { filterId: 'cpp.exception' };
  assert.equal(exceptionTool.meta.inputSchema.safeParse({ filterOptions: repeat(128, filterOption) }).success, true,
    'filterOptions accepts 128 entries');
  assert.equal(exceptionTool.meta.inputSchema.safeParse({ filterOptions: repeat(129, filterOption) }).success, false,
    'filterOptions rejects 129 entries');
});
