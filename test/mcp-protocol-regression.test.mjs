// Protocol-level regression suite for the MCP surface (roadmap P3.03):
// sessionId routing through the SDK executor, cancel-signal wiring into the
// DAP operation context, JSON-RPC error contracts, shutdown, and the full
// tool inventory/schema advertisement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const serverPath = fileURLToPath(new URL('../src/index.js', import.meta.url));
const fakeAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter.mjs', import.meta.url));
const pendingThreadsAdapter = fileURLToPath(new URL('../fixtures/fake-dap-adapter-pending-threads.mjs', import.meta.url));

function launchServer(env = {}) {
    const child = spawn(process.execPath, [serverPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, QWEN_DAP_MCP_HOL_GUARD: '0', ...env },
        windowsHide: true,
    });
    const pending = new Map();
    const receivedIds = new Set();
    let nextId = 1;
    let exitCode = null;
    const exited = new Promise((resolve) => child.on('exit', (code) => { exitCode = code; resolve(code); }));
    const rl = createInterface({ input: child.stdout, crlfDelay: Infinity });
    rl.on('line', (line) => {
        let msg;
        try { msg = JSON.parse(line); } catch { return; }
        if (msg.id === undefined) return;
        receivedIds.add(msg.id);
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(JSON.stringify(msg.error)));
        else entry.resolve(msg.result);
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', () => {});
    const request = (method, params) => {
        const id = nextId++;
        const promise = new Promise((resolve, reject) => {
            const timer = setTimeout(() => { pending.delete(id); reject(new Error('MCP timeout ' + method)); }, 20000);
            pending.set(id, { resolve, reject, timer });
        });
        child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
        return { id, promise };
    };
    const send = async (method, params) => (await request(method, params).promise);
    const notify = (method, params = {}) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
    const close = async () => {
        for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(new Error('MCP client closing')); }
        pending.clear();
        rl.close();
        child.stdin.end();
        const code = await Promise.race([exited, new Promise((resolve) => setTimeout(() => resolve(null), 5000))]);
        if (code === null) child.kill('SIGKILL');
        return code;
    };
    return { child, request, send, notify, close, receivedIds, exited, get exitCode() { return exitCode; } };
}

async function handshake(client) {
    const result = await client.send('initialize', {
        protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'qwen-dap-protocol-test', version: '0.20.0' },
    });
    assert.equal(result.serverInfo?.name, 'qwen-dap-mcp');
    client.notify('notifications/initialized');
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// In-process server construction with explicit env overrides, restored after.
async function withTestServer(envOverrides, action) {
    const { createServer } = await import('../src/server.js');
    const keys = Object.keys(envOverrides);
    const previous = keys.map((key) => process.env[key]);
    Object.assign(process.env, envOverrides);
    const server = createServer();
    try {
        return await action(server);
    } finally {
        await server.close();
        keys.forEach((key, index) => {
            if (previous[index] === undefined) delete process.env[key];
            else process.env[key] = previous[index];
        });
    }
}

const requestCtx = (signal) => ({ mcpReq: { signal } });

async function startFakeAdapter(server, sessionId, adapterFile, requestTimeoutMs) {
    const tools = server._registeredTools;
    const startArgs = {
        adapterCommand: process.execPath,
        adapterArgs: [adapterFile],
        adapterId: 'fake',
        ...(requestTimeoutMs === undefined ? {} : { requestTimeoutMs }),
        ...(sessionId === undefined ? {} : { sessionId }),
    };
    const started = await tools.debug_start.executor(startArgs, requestCtx());
    assert.ok(!started.isError, 'debug_start failed: ' + JSON.stringify(started));
    const launched = await tools.debug_launch.executor({ configuration: { program: 'fake-program' }, ...(sessionId === undefined ? {} : { sessionId }) }, requestCtx());
    assert.ok(!launched.isError, 'debug_launch failed: ' + JSON.stringify(launched));
}

test('debug_status and debug_threads route by sessionId (regression: absent inputSchema dropped the sessionId argument)', { timeout: 60000 }, async () => {
    await withTestServer({ QWEN_DAP_MCP_TOOLSET: 'full', QWEN_DAP_MCP_HOL_GUARD: '0' }, async (server) => {
        const tools = server._registeredTools;
        const created = await tools.debug_sessions.executor({ action: 'create', sessionId: 'probe-a' }, requestCtx());
        assert.ok(!created.isError, 'session creation failed: ' + JSON.stringify(created));
        // The default session gets a live adapter; probe-a must stay untouched.
        await startFakeAdapter(server, undefined, fakeAdapter);

        const probeStatus = await tools.debug_status.executor({ sessionId: 'probe-a' }, requestCtx());
        assert.ok(!probeStatus.isError, 'probe status failed: ' + JSON.stringify(probeStatus));
        assert.equal(probeStatus.structuredContent.adapterRunning, false, 'sessionId probe-a must resolve to the untouched probe session, not the default session');
        assert.equal(probeStatus.structuredContent.sessionId, 'probe-a', 'status must expose the routed session ID for observability');

        const defaultStatus = await tools.debug_status.executor({}, requestCtx());
        assert.ok(!defaultStatus.isError, 'default status failed: ' + JSON.stringify(defaultStatus));
        assert.equal(defaultStatus.structuredContent.adapterRunning, true, 'default session keeps its adapter');
        assert.equal(defaultStatus.structuredContent.sessionId, 'default', 'default session ID must be observable');

        const probeThreads = await tools.debug_threads.executor({ sessionId: 'probe-a' }, requestCtx());
        assert.equal(probeThreads.isError, true, 'threads on the adapter-less probe session must fail instead of silently reading the default session');
        const defaultThreads = await tools.debug_threads.executor({}, requestCtx());
        assert.ok(!defaultThreads.isError, 'threads on the default session must succeed: ' + JSON.stringify(defaultThreads));
    });
});

test('MCP request cancellation aborts a pending DAP request through the operation context', { timeout: 60000 }, async () => {
    await withTestServer({ QWEN_DAP_MCP_TOOLSET: 'full', QWEN_DAP_MCP_HOL_GUARD: '0' }, async (server) => {
        const tools = server._registeredTools;
        // requestTimeoutMs 2000 keeps the red phase fast: without signal wiring
        // the pending threads request fails with a timeout instead of a cancel.
        await startFakeAdapter(server, undefined, pendingThreadsAdapter, 2000);

        const alreadyAborted = new AbortController();
        alreadyAborted.abort('pre-cancelled request');
        await assert.rejects(
            () => tools.debug_snapshot.executor({}, requestCtx(alreadyAborted.signal)),
            /cancelled/i,
            'an already-aborted MCP request must not start a new DAP operation',
        );

        const abortController = new AbortController();
        const abortTimer = setTimeout(() => abortController.abort('agent cancel'), 250);
        const startedAt = Date.now();
        let result;
        try {
            result = await tools.debug_snapshot.executor({}, requestCtx(abortController.signal));
        } finally {
            clearTimeout(abortTimer);
        }
        const elapsedMs = Date.now() - startedAt;
        assert.equal(result.isError, true, 'a cancelled snapshot must surface as a tool error');
        assert.match(result.content[0].text, /cancelled/i, 'the error must be the cancellation, not the request timeout');
        assert.ok(elapsedMs < 1800, `cancellation must beat the 2000 ms DAP request timeout; took ${elapsedMs} ms`);
    });
});

test('MCP protocol: invalid arguments render as tool errors while unknown tools return JSON-RPC errors', { timeout: 30000 }, async () => {
    const client = launchServer({ QWEN_DAP_MCP_TOOLSET: 'full' });
    try {
        await handshake(client);
        // Schema violations render as tool error results; unknown tools fail as
        // JSON-RPC errors (see the assertion below).
        const invalid = await client.send('tools/call', { name: 'debug_events', arguments: { limit: 0 } });
        assert.equal(invalid.isError, true, 'limit 0 violates the positive-integer schema and must fail');
        assert.match(invalid.content[0].text, /Input validation error/, 'the failure must name the input validation problem');
        await assert.rejects(
            () => client.send('tools/call', { name: 'debug_tool_that_does_not_exist', arguments: {} }),
            (error) => /not found/.test(error.message),
            'unknown tools must fail as JSON-RPC errors',
        );
        const status = await client.send('tools/call', { name: 'debug_status', arguments: {} });
        assert.ok(!status.isError, 'the server must stay healthy after protocol errors');
    } finally {
        await client.close();
    }
});

test('MCP protocol: a cancelled request gets no response, the server stays healthy, and stdin EOF exits cleanly', { timeout: 60000 }, async () => {
    const client = launchServer({ QWEN_DAP_MCP_TOOLSET: 'full' });
    try {
        await handshake(client);
        const started = await client.send('tools/call', {
            name: 'debug_start',
            arguments: { adapterCommand: process.execPath, adapterArgs: [pendingThreadsAdapter], adapterId: 'fake', requestTimeoutMs: 1000 },
        });
        assert.ok(!started.isError, 'debug_start failed: ' + JSON.stringify(started));
        const launched = await client.send('tools/call', { name: 'debug_launch', arguments: { configuration: { program: 'fake-program' } } });
        assert.ok(!launched.isError, 'debug_launch failed: ' + JSON.stringify(launched));

        const snapshot = client.request('tools/call', { name: 'debug_snapshot', arguments: {} });
        // The cancelled request must never receive a response, so its promise
        // stays pending until the client closes; keep the rejection handled.
        snapshot.promise.catch(() => {});
        await delay(300);
        client.notify('notifications/cancelled', { requestId: snapshot.id, reason: 'agent cancel' });
        await delay(1600);
        assert.ok(!client.receivedIds.has(snapshot.id), 'a cancelled request must not receive a response');

        const status = await client.send('tools/call', { name: 'debug_status', arguments: {} });
        assert.ok(!status.isError, 'the server must stay healthy after a cancelled request');
        const exitCode = await client.close();
        assert.equal(exitCode, 0, 'stdin EOF must shut the server down cleanly');
    } finally {
        await client.close();
    }
});

test('full toolset advertises complete schemas and the optional sessionId on every routed tool', { timeout: 30000 }, async () => {
    const client = launchServer({ QWEN_DAP_MCP_TOOLSET: 'full' });
    try {
        await handshake(client);
        const listed = await client.send('tools/list', {});
        const tools = listed.tools;
        assert.equal(tools.length, 68, 'the full toolset must expose exactly 68 tools');
        assert.equal(new Set(tools.map((tool) => tool.name)).size, tools.length, 'tool names must be unique');
        for (const tool of tools) {
            assert.ok(typeof tool.description === 'string' && tool.description.length > 0, `${tool.name} needs a description`);
            assert.ok(typeof tool.title === 'string' && tool.title.length > 0, `${tool.name} needs a title`);
            assert.equal(tool.inputSchema?.type, 'object', `${tool.name} must advertise an object inputSchema`);
        }
        const excludedFromRouting = new Set(['debug_sessions', 'debug_compare_runs']);
        const routed = tools.filter((tool) => !excludedFromRouting.has(tool.name));
        assert.equal(routed.length, 66, '66 of 68 tools participate in sessionId routing');
        for (const tool of routed) {
            assert.ok(tool.inputSchema?.properties?.sessionId !== undefined, `${tool.name} must advertise the optional sessionId parameter`);
        }
        for (const name of ['debug_status', 'debug_threads']) {
            const tool = tools.find((candidate) => candidate.name === name);
            assert.ok(tool.inputSchema?.properties?.sessionId !== undefined, `${name} must advertise sessionId so clients can route it`);
        }
    } finally {
        await client.close();
    }
});