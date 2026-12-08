import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { AGENT_TOOL_NAMES, FORENSICS_TOOL_NAMES } from '../src/toolset.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const skillPath = join(root, 'skills', 'native-runtime-debug', 'SKILL.md');
const skill = readFileSync(skillPath, 'utf8');

function listTools(toolset) {
    return new Promise((resolve, reject) => {
        const env = { ...process.env };
        if (toolset) {
            env.QWEN_DAP_MCP_TOOLSET = toolset;
        } else {
            delete env.QWEN_DAP_MCP_TOOLSET;
            delete env.QWEN_DAP_MCP_PROFILE;
        }
        const child = spawn(process.execPath, [join(root, 'src', 'index.js')], {
            cwd: root,
            env,
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        let buffer = '';
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error('tools/list timed out'));
        }, 30000);
        child.stdout.on('data', (data) => {
            buffer += data.toString();
            let index;
            while ((index = buffer.indexOf('\n')) >= 0) {
                const line = buffer.slice(0, index);
                buffer = buffer.slice(index + 1);
                if (!line.trim()) continue;
                let message;
                try {
                    message = JSON.parse(line);
                } catch {
                    continue;
                }
                if (message.id === 2) {
                    clearTimeout(timer);
                    child.kill();
                    resolve(message.result.tools.map((tool) => tool.name));
                    return;
                }
            }
        });
        child.stderr.on('data', () => {});
        child.on('error', (error) => {
            clearTimeout(timer);
            reject(error);
        });
        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'skill-consistency', version: '1' } },
        }) + '\n');
        child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
        child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
    });
}

test('skill mentions only tools that the full toolset actually registers', async () => {
    const fullTools = new Set(await listTools('full'));
    const mentioned = [...new Set(skill.match(/debug_[A-Za-z0-9_]+/g) ?? [])];
    assert.ok(mentioned.length >= 18, 'skill must reference the agent toolset');
    for (const name of mentioned) {
        assert.ok(fullTools.has(name), `skill references unregistered tool: ${name}`);
    }
});

test('skill covers every default agent tool and names the higher tiers', () => {
    for (const name of AGENT_TOOL_NAMES) {
        assert.ok(skill.includes(name), `agent tool missing from skill: ${name}`);
    }
    assert.equal(AGENT_TOOL_NAMES.size, 18, 'agent toolset is the compact 18-tool surface');
    assert.match(skill, /## Tool selection/);
    assert.match(skill, /`forensics` toolset/);
    assert.match(skill, /`full` toolset/);
});

test('skill enumerates the complete forensics tier beyond the agent set', () => {
    for (const name of FORENSICS_TOOL_NAMES) {
        if (AGENT_TOOL_NAMES.has(name)) continue;
        assert.ok(skill.includes(name), `forensics tool missing from skill: ${name}`);
    }
});

test('skill documentation links exist in the repository', () => {
    const links = [...new Set(skill.match(/docs\/[A-Za-z0-9._-]+\.md/g) ?? [])];
    assert.ok(links.length >= 3, 'skill must link the project documentation');
    for (const link of links) {
        assert.ok(existsSync(join(root, link)), `skill links missing document: ${link}`);
    }
});

test('default toolset exposes exactly the 18 agent tools', async () => {
    const tools = await listTools(undefined);
    assert.deepEqual([...tools].sort(), [...AGENT_TOOL_NAMES].sort());
});
