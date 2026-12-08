// P3.05 — Local model-driven MCP E2E against an OpenAI-compatible endpoint.
// Free (no paid API): requires a reachable local Qwen endpoint and a compiled
// crash fixture. Never part of ordinary CI; opt-in via this script.
// Exit codes: 0 = verified, 2 = blocked (endpoint/fixture unavailable), 1 = failed.
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {existsSync, realpathSync} from 'node:fs';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {eventsFrom, verifiedQwenMcpInvocation, verifiedCrashDiagnosis} from './mcp-e2e-trace.mjs';

// Node ≥ 20.12 rejects spawning .cmd/.bat shims without a shell (EINVAL), so
// resolve the CLI's JS entry point and launch it with the current node binary.
function resolveQwenEntry() {
  if (process.env.QWEN_CLI_PATH) {
    const explicit = resolve(process.env.QWEN_CLI_PATH);
    return existsSync(explicit) ? explicit : undefined;
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const appData = process.env.AppData ?? join(process.env.USERPROFILE ?? '', 'AppData', 'Roaming');
    candidates.push(join(appData, 'npm', 'node_modules', '@qwen-code', 'qwen-code', 'cli-entry.js'));
    const where = spawnSync('where.exe', ['qwen.cmd'], {encoding: 'utf8', windowsHide: true, timeout: 5000});
    const shim = !where.error && where.status === 0
      ? where.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean)
      : undefined;
    if (shim) candidates.push(join(dirname(shim), 'node_modules', '@qwen-code', 'qwen-code', 'cli-entry.js'));
  }
  else {
    const which = spawnSync('which', ['qwen'], {encoding: 'utf8', windowsHide: true, timeout: 5000});
    const shim = !which.error && which.status === 0
      ? which.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean)
      : undefined;
    if (shim) {
      try {
        const target = realpathSync(shim);
        if (target.endsWith('.js')) candidates.push(target);
      }
      catch { /* unreadable shim */ }
    }
  }
  return candidates.find((candidate) => existsSync(candidate));
}

const root = fileURLToPath(new URL('../', import.meta.url));
const server = join(root, 'dist', 'index.js');
const serverName = 'qwen-dap-mcp';
const endpoint = (process.env.QWEN_LOCAL_E2E_ENDPOINT ?? 'http://127.0.0.1:8080/v1').replace(/\/+$/, '');
const model = process.env.QWEN_LOCAL_E2E_MODEL ?? 'qwen4-35b-a3b';
const fixtureBinary = process.env.NATIVE_DAP_BINARY
  ?? join(root, 'integration', 'bin', process.platform === 'win32' ? 'native-debug.exe' : 'native-debug');
const prompt = 'Diagnose the native crash fixture with the qwen-dap-mcp tools. Call debug_this_crash exactly once with mode=\'lldb-dap\', program=\''
  + fixtureBinary + '\', args=[\'crash\'], timeoutMs=30000. Then summarize the tool result: crashing function, fault reason, top frame. Base every claim on the tool result.';

function runCli(binary, args, env, timeoutMs, cwd) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(binary, args, {cwd, env, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
    let stdout = '';
    let exceeded = false;
    let expired = false;
    const timer = setTimeout(() => {expired = true; child.kill('SIGKILL');}, timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      stdout += chunk;
      if (stdout.length > 4_000_000) {exceeded = true; child.kill('SIGKILL');}
    });
    child.stderr.on('data', () => {});
    child.once('error', error => {clearTimeout(timer); reject(error);});
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      if (expired) reject(new Error(binary + ' exceeded its timeout'));
      else if (exceeded) reject(new Error(binary + ' output exceeded 4 MB'));
      else if (code !== 0) reject(new Error(binary + ' exited with ' + String(code) + '/' + String(signal)));
      else resolveRun(stdout);
    });
  });
}

async function endpointAvailable() {
  try {
    const response = await fetch(endpoint + '/models', {signal: AbortSignal.timeout(5000)});
    return response.ok;
  } catch {
    return false;
  }
}

async function main() {
  if (!existsSync(server)) {
    process.stdout.write('BLOCKED: dist/index.js missing — run npm run build first.\n');
    process.exitCode = 2;
    return;
  }
  if (!existsSync(fixtureBinary)) {
    process.stdout.write('BLOCKED: crash fixture not compiled at ' + fixtureBinary + ' (set NATIVE_DAP_BINARY or compile integration/fixture/native-debug.cpp).\n');
    process.exitCode = 2;
    return;
  }
  const cliEntry = resolveQwenEntry();
  if (!cliEntry) {
    process.stdout.write('BLOCKED: Qwen CLI entry point not found — install the Qwen CLI or set QWEN_CLI_PATH to cli-entry.js.\n');
    process.exitCode = 2;
    return;
  }
  if (!await endpointAvailable()) {
    process.stdout.write('BLOCKED: local Qwen endpoint ' + endpoint + ' is not reachable — no simulation, no paid fallback.\n');
    process.exitCode = 2;
    return;
  }
  const temp = await mkdtemp(join(tmpdir(), 'qwen-local-e2e-'));
  try {
    const config = join(temp, 'mcp.json');
    await writeFile(config, JSON.stringify({mcpServers: {
      [serverName]: {
        type: 'stdio',
        command: process.execPath,
        args: [server],
        env: {QWEN_DAP_MCP_TOOLSET: 'agent', QWEN_DAP_MCP_HOL_GUARD: '0'},
      },
    }}));
    const output = await runCli(
      process.execPath,
      [
        cliEntry,
        '--safe-mode', '-y', '--mcp-config', config,
        '--openai-base-url', endpoint, '--openai-api-key', 'local', '--auth-type', 'openai',
        '-m', model, '--output-format', 'json',
        '--max-session-turns', '8', '--max-wall-time', '8m', '--max-tool-calls', '10',
        prompt,
      ],
      {...process.env, QWEN_CODE_SUPPRESS_YOLO_WARNING: '1'},
      600000,
      root,
    );
    const events = eventsFrom(output);
    assert.ok(verifiedQwenMcpInvocation(events, 'debug_this_crash'),
      'Qwen did not produce a successful structured debug_this_crash MCP tool result');
    assert.ok(verifiedCrashDiagnosis(events),
      'the successful debug_this_crash result carries no crash_marker/faultLocation diagnosis evidence');
    process.stdout.write('Qwen local model (' + model + '): crash diagnosis verified via structured MCP tool trace\n');
  } finally {
    await rm(temp, {recursive: true, force: true});
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    process.stderr.write('Local model E2E failed: ' + error.message + '\n');
    process.exitCode = 1;
  });
}