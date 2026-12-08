// P3.15: the debug_adopt_child handler body — previously only the schema and
// sanitizeStartConfiguration were covered. The handler runs against the rich
// fixture adapter through an explicit adapterPath, so the full adopt path
// (discovery -> child start -> launch/attach -> structured result) and its
// error/cleanup branches execute without a real debugger.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DapSessionRegistry } from '../src/dap/session-registry.js';
import { registerChildDebugTools } from '../src/tools/child-debug.js';

const fixture = fileURLToPath(new URL('../fixtures/fake-dap-adapter-rich.mjs', import.meta.url));
const CHILD_DEBUG_ENV = 'QWEN_DAP_MCP_CHILD_DEBUG';

function captureHandler(reverseRequests = []) {
    let handler;
    const server = {
        registerTool(_name, _config, registeredHandler) {
            handler = registeredHandler;
        },
    };
    const parentSession = { connection: { recentReverseRequests: reverseRequests } };
    const registry = new DapSessionRegistry();
    registerChildDebugTools(server, parentSession, registry);
    assert.ok(handler, 'registerChildDebugTools must register debug_adopt_child');
    return { handler, registry };
}

function withChildDebugEnabled(action) {
    const original = process.env[CHILD_DEBUG_ENV];
    process.env[CHILD_DEBUG_ENV] = '1';
    try {
        return action();
    }
    finally {
        if (original === undefined)
            delete process.env[CHILD_DEBUG_ENV];
        else
            process.env[CHILD_DEBUG_ENV] = original;
    }
}

test('debug_adopt_child fails closed while child adoption is disabled', async () => {
    const original = process.env[CHILD_DEBUG_ENV];
    delete process.env[CHILD_DEBUG_ENV];
    try {
        const { handler } = captureHandler([{ command: 'startDebugging', arguments: { configuration: { request: 'launch', program: 'child' } } }]);
        const result = await handler({ requestIndex: 0, adapter: 'lldb-dap', requestTimeoutMs: 30000 });
        assert.equal(result.isError, true);
        assert.match(result.content[0].text, /Child adoption is disabled/);
    }
    finally {
        if (original !== undefined)
            process.env[CHILD_DEBUG_ENV] = original;
    }
});

test('debug_adopt_child reports a missing captured request fail-closed', async () => {
    await withChildDebugEnabled(async () => {
        const { handler } = captureHandler([]);
        const result = await handler({ requestIndex: 0, adapter: 'lldb-dap', requestTimeoutMs: 30000 });
        assert.equal(result.isError, true);
        assert.match(result.content[0].text, /No captured startDebugging request/);
    });
});

test('debug_adopt_child rejects an attach configuration without a pid', async () => {
    await withChildDebugEnabled(async () => {
        const { handler } = captureHandler([{ command: 'startDebugging', arguments: { configuration: { request: 'attach' } } }]);
        const result = await handler({ requestIndex: 0, adapter: 'lldb-dap', requestTimeoutMs: 30000 });
        assert.equal(result.isError, true);
        assert.match(result.content[0].text, /requires a positive numeric pid/);
    });
});

test('debug_adopt_child adopts a captured launch request into a real child session', async () => {
    await withChildDebugEnabled(async () => {
        const { handler, registry } = captureHandler([{
            command: 'startDebugging',
            arguments: { configuration: { request: 'launch', program: process.execPath, args: ['--child'], stopOnEntry: true } },
        }]);
        const result = await handler({ requestIndex: 0, adapter: 'lldb-dap', adapterPath: fixture, requestTimeoutMs: 5000 });
        assert.equal(result.isError, undefined, `structured result expected: ${result.content?.[0]?.text}`);
        const structured = result.structuredContent;
        assert.equal(structured.action, 'adopt');
        assert.equal(structured.adapter, 'lldb-dap');
        assert.equal(structured.request, 'launch');
        assert.equal(structured.result.request, 'launch');
        assert.ok(structured.capabilities);
        assert.equal(typeof structured.childSessionId, 'string');
        assert.ok(registry.has(structured.childSessionId));
        assert.ok(structured.sessions.some((entry) => entry.sessionId === structured.childSessionId));
        assert.equal(structured.sourceRequest.command, 'startDebugging');
        await registry.close(structured.childSessionId, false);
        assert.equal(registry.has(structured.childSessionId), false);
    });
});

test('debug_adopt_child adopts a captured pid attach request', async () => {
    await withChildDebugEnabled(async () => {
        const { handler, registry } = captureHandler([{
            command: 'startDebugging',
            arguments: { configuration: { request: 'attach', pid: 4242, program: process.execPath } },
        }]);
        const result = await handler({ requestIndex: 0, adapter: 'codelldb', adapterPath: fixture, requestTimeoutMs: 5000 });
        assert.equal(result.isError, undefined);
        const structured = result.structuredContent;
        assert.equal(structured.request, 'attach');
        assert.equal(structured.result.request, 'attach');
        await registry.close(structured.childSessionId, false);
    });
});

test('debug_adopt_child surfaces a failed child initialize and closes the session', async () => {
    const original = process.env.RICH_INITIALIZE_FAIL;
    process.env.RICH_INITIALIZE_FAIL = '1';
    try {
        await withChildDebugEnabled(async () => {
            const { handler, registry } = captureHandler([{
                command: 'startDebugging',
                arguments: { configuration: { request: 'launch', program: 'child-app' } },
            }]);
            const result = await handler({ requestIndex: 0, adapter: 'lldb-dap', adapterPath: fixture, requestTimeoutMs: 5000 });
            assert.equal(result.isError, true);
            assert.match(result.content[0].text, /initialize failed/);
            assert.equal(registry.list().some((entry) => entry.snapshot.adapterRunning), false, 'the failed child session must be removed');
        });
    }
    finally {
        if (original === undefined)
            delete process.env.RICH_INITIALIZE_FAIL;
        else
            process.env.RICH_INITIALIZE_FAIL = original;
    }
});

test('debug_adopt_child surfaces adapter discovery failures', async () => {
    await withChildDebugEnabled(async () => {
        const { handler } = captureHandler([{
            command: 'startDebugging',
            arguments: { configuration: { request: 'launch', program: 'child-app' } },
        }]);
        const missing = join(tmpdir(), 'qwen-dap-mcp-missing-gdb-dap-4304827');
        const result = await handler({ requestIndex: 0, adapter: 'gdb', adapterPath: missing, requestTimeoutMs: 5000 });
        assert.equal(result.isError, true);
        assert.match(result.content[0].text, /does not exist or cannot be accessed/);
    });
});