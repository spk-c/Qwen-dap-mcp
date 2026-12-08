import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DapSessionRegistry } from '../src/dap/session-registry.js';
import { annotateToolRegistrar, filterToolRegistrar } from '../src/toolset.js';
import { routeSessionToolRegistrar } from '../src/tools/session-routing.js';
import {
    DEBUG_SESSION_CONTROL_ANNOTATIONS,
    LOCAL_TARGET_EXECUTION_ANNOTATIONS,
    READ_ONLY_LOCAL_TOOL_ANNOTATIONS,
    SESSION_MUTATING_LOCAL_TOOL_ANNOTATIONS,
    SESSION_TEARDOWN_ANNOTATIONS,
} from '../src/tools/tool-annotations.js';
import { registerSessionTools } from '../src/tools/register-session-tools.js';
import { registerDifferentialTools } from '../src/tools/register-differential-tools.js';
import { registerDebugTools } from '../src/tools/register-debug-tools.js';
import { registerLldbDapTools } from '../src/tools/register-lldb-dap-tools.js';
import { registerGdbDapTools } from '../src/tools/register-gdb-dap-tools.js';
import { registerRunToStopTool } from '../src/tools/run-to-stop.js';
import { registerAgentDiagnosticTools } from '../src/tools/agent-diagnostics.js';
import { registerAdvancedRuntimeTools } from '../src/tools/advanced-runtime.js';
import { registerRuntimeV2Tools } from '../src/tools/runtime-v2.js';
import { registerChildDebugTools } from '../src/tools/child-debug.js';
import { registerHangDiagnosticTool } from '../src/tools/hang-diagnostics.js';
import { registerFindWriterTool } from '../src/tools/find-writer.js';
import { registerValueTracingTool } from '../src/tools/value-tracing.js';
import { registerDumpTools } from '../src/tools/register-dump-tools.js';

const READ_ONLY_LOCAL_TOOLS = [
    'debug_codelldb_info',
    'debug_data_breakpoint_info',
    'debug_threads',
    'debug_stack',
    'debug_scopes',
    'debug_variables',
    'debug_modules',
    'debug_disassemble',
    'debug_read_memory',
    'debug_exception_info',
    'debug_events',
    'debug_snapshot',
    'debug_status',
    'debug_compare_runs',
    'debug_runtime_report',
    'debug_cluster_crashes',
    'debug_regression_oracle',
    'debug_child_requests',
    'debug_diagnose_stop',
    'debug_source_disassembly',
    'debug_lldb_dap_info',
    'debug_gdb_info',
    'debug_symbol_doctor',
    'debug_adaptive_evidence',
    'debug_crash_families',
    'debug_cpp_object',
    'debug_adapter_doctor',
];
const SESSION_CONTROL_TOOLS = [
    'debug_step',
    'debug_evaluate',
    'debug_find_writer',
    'debug_trace_value',
    'debug_causal_trace',
    'debug_progress_probe',
    'debug_reverse_execution',
    'debug_trace_lifetime',
    'debug_thread_timeline',
    'debug_set_breakpoints',
    'debug_set_source_breakpoints',
    'debug_set_function_breakpoints',
    'debug_set_instruction_breakpoints',
    'debug_set_data_breakpoints',
    'debug_set_exception_breakpoints',
    'debug_pause',
    'debug_continue',
];
const LOCAL_TARGET_EXECUTION_TOOLS = [
    'debug_start',
    'debug_launch',
    'debug_attach',
    'debug_start_codelldb',
    'debug_launch_codelldb',
    'debug_attach_codelldb',
    'debug_start_gdb',
    'debug_launch_gdb',
    'debug_attach_gdb',
    'debug_attach_gdb_remote',
    'debug_start_lldb_dap',
    'debug_launch_lldb_dap',
    'debug_attach_lldb_dap',
    'debug_attach_lldb_dap_remote',
    'debug_this_crash',
    'debug_this_hang',
    'debug_adopt_child',
    'debug_run_to_stop',
    'debug_time_travel',
];
const SESSION_MUTATING_TOOLS = ['debug_dump_batch', 'debug_open_dump'];
const SESSION_TEARDOWN_TOOLS = ['debug_sessions', 'debug_disconnect'];
// debug_evidence_bundle uses the file-local LOCAL_ARTIFACT_WRITE_ANNOTATIONS
// constant in runtime-v2.ts; its values are locked in here literally.
const LOCAL_ARTIFACT_WRITE_VALUES = {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: false,
};

function mockSession() {
    return {
        connection: { recentReverseRequests: [], recentEvents: [] },
        snapshot: () => ({ adapterRunning: false, recentEvents: [], recentAdapterStderr: [] }),
        async start() { return { capabilities: {} }; },
        async attach() { return { attached: true }; },
        async launch() { return { launched: true }; },
        async disconnect() { return { disconnected: true }; },
    };
}

function registerAllTools() {
    const registry = new DapSessionRegistry();
    const session = mockSession();
    const tools = new Map();
    const server = {
        registerTool(name, config, handler) {
            tools.set(name, { config, handler });
            return { disable() { }, enable() { }, update() { }, remove() { } };
        },
    };
    const annotatedServer = annotateToolRegistrar(server);
    const routedServer = routeSessionToolRegistrar(annotatedServer, registry);
    const registrationServer = filterToolRegistrar(routedServer, 'full');
    registerSessionTools(registrationServer, registry);
    registerDifferentialTools(registrationServer, registry);
    registerDebugTools(registrationServer, session);
    registerLldbDapTools(registrationServer, session);
    registerGdbDapTools(registrationServer, session);
    registerRunToStopTool(registrationServer, session);
    registerAgentDiagnosticTools(registrationServer, session);
    registerAdvancedRuntimeTools(registrationServer, session);
    registerRuntimeV2Tools(registrationServer, session);
    registerChildDebugTools(registrationServer, session, registry);
    registerHangDiagnosticTool(registrationServer, session);
    registerFindWriterTool(registrationServer, session);
    registerValueTracingTool(registrationServer, session);
    registerDumpTools(registrationServer, session);
    return tools;
}

test('every registered tool carries a complete four-hint annotation object', () => {
    const tools = registerAllTools();
    assert.equal(tools.size, 68, 'the full toolset must expose exactly 68 registered tools');
    for (const [name, tool] of tools) {
        assert.equal(typeof tool.handler, 'function', `${name} must register a callable handler`);
        const annotations = tool.config.annotations;
        assert.ok(annotations, `${name} must carry behavior annotations (explicit or toolset default)`);
        assert.deepEqual(Object.keys(annotations).sort(), [
            'destructiveHint',
            'idempotentHint',
            'openWorldHint',
            'readOnlyHint',
        ], `${name} must expose exactly the four MCP tool annotations`);
        for (const hint of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint']) {
            assert.equal(typeof annotations[hint], 'boolean', `${name}.${hint} must be a boolean`);
        }
    }
});

test('the annotation matrix classifies all 68 tools into the five shared conventions', () => {
    const tools = registerAllTools();
    const expected = new Map();
    for (const name of READ_ONLY_LOCAL_TOOLS)
        expected.set(name, READ_ONLY_LOCAL_TOOL_ANNOTATIONS);
    for (const name of SESSION_CONTROL_TOOLS)
        expected.set(name, DEBUG_SESSION_CONTROL_ANNOTATIONS);
    for (const name of LOCAL_TARGET_EXECUTION_TOOLS)
        expected.set(name, LOCAL_TARGET_EXECUTION_ANNOTATIONS);
    for (const name of SESSION_MUTATING_TOOLS)
        expected.set(name, SESSION_MUTATING_LOCAL_TOOL_ANNOTATIONS);
    for (const name of SESSION_TEARDOWN_TOOLS)
        expected.set(name, SESSION_TEARDOWN_ANNOTATIONS);
    assert.deepEqual(
        [...expected.keys()].concat('debug_evidence_bundle').sort(),
        [...tools.keys()].sort(),
        'the matrix must cover exactly the registered tool surface');
    for (const [name, annotations] of expected) {
        assert.equal(
            tools.get(name).config.annotations,
            annotations,
            `${name} must reference the shared annotation constant (${JSON.stringify(annotations)})`);
    }
    // debug_evidence_bundle uses the file-local LOCAL_ARTIFACT_WRITE_ANNOTATIONS
    // constant in runtime-v2.ts, so it is locked in by value instead of reference.
    assert.deepEqual(
        tools.get('debug_evidence_bundle').config.annotations,
        LOCAL_ARTIFACT_WRITE_VALUES,
        'debug_evidence_bundle must keep the local artifact write values');
});

test('F-45: lldb-dap lifecycle tools follow the LOCAL_TARGET_EXECUTION convention like GDB and CodeLLDB', () => {
    const tools = registerAllTools();
    for (const name of ['debug_start_lldb_dap', 'debug_launch_lldb_dap', 'debug_attach_lldb_dap', 'debug_attach_lldb_dap_remote']) {
        assert.equal(
            tools.get(name).config.annotations,
            LOCAL_TARGET_EXECUTION_ANNOTATIONS,
            `${name} must use the shared LOCAL_TARGET_EXECUTION constant, not DEBUG_SESSION_CONTROL`);
    }
});

test('F-45: GDB, CodeLLDB, and generic lifecycle tools keep the LOCAL_TARGET_EXECUTION convention', () => {
    const tools = registerAllTools();
    for (const name of ['debug_start_gdb', 'debug_launch_gdb', 'debug_attach_gdb', 'debug_attach_gdb_remote',
        'debug_start_codelldb', 'debug_launch_codelldb', 'debug_attach_codelldb',
        'debug_start', 'debug_launch', 'debug_attach']) {
        assert.equal(
            tools.get(name).config.annotations,
            LOCAL_TARGET_EXECUTION_ANNOTATIONS,
            `${name} must stay LOCAL_TARGET_EXECUTION`);
    }
});

test('F-41: debug_sessions keeps the conservative teardown annotation and classifies its actions in the description', () => {
    const tools = registerAllTools();
    const sessions = tools.get('debug_sessions');
    assert.equal(
        sessions.config.annotations,
        SESSION_TEARDOWN_ANNOTATIONS,
        'the mixed list/create/close surface keeps the conservative union annotation (same pattern as debug_time_travel)');
    assert.match(sessions.config.description, /read-only/i, 'the description must classify list as read-only');
    assert.match(sessions.config.description, /idempotent/i, 'the description must classify list as idempotent');
    assert.match(sessions.config.description, /destructive/i, 'the description must classify close as destructive');
});

test('F-24: debug_evidence_bundle declares the local artifact write behavior', () => {
    const tools = registerAllTools();
    assert.deepEqual(
        tools.get('debug_evidence_bundle').config.annotations,
        LOCAL_ARTIFACT_WRITE_VALUES,
        'the evidence export/import tool is a local file writer, not read-only');
});

test('debug_sessions list behaves read-only against the real registry', async () => {
    const tools = registerAllTools();
    const result = await tools.get('debug_sessions').handler({ action: 'list' });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.action, 'list');
    assert.ok(Array.isArray(result.structuredContent.sessions));
    assert.equal(result.structuredContent.sessions.length, 1, 'the constructor pre-creates exactly the default session');
    assert.equal(result.structuredContent.sessions[0].isDefault, true);
});