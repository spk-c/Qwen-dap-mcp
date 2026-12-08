// N-3 regression: decodeMemory must reject malformed adapter base64 exactly
// like the debug readMemory path does, instead of silently dropping invalid
// characters through the lenient Buffer.from(…, 'base64') decoding.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBase64Strict, formatMemoryResult } from '../src/tools/register-debug-tools.js';
import { registerRuntimeV2Tools } from '../src/tools/runtime-v2.js';

function mockCppObjectSession(memoryData) {
  return {
    async runtimeSnapshot() {
      return {
        thread: { id: 1, name: 'main' },
        frame: { id: 2, name: 'work', line: 5, source: { path: '/proj/work.cpp' } },
        stack: [],
        locals: [],
        registers: [],
        disassembly: [],
        modules: [],
      };
    },
    async readMemory() { return { data: memoryData }; },
  };
}

function cppObjectTool(session) {
  const tools = new Map();
  const server = { registerTool(name, meta, handler) { tools.set(name, { meta, handler }); } };
  registerRuntimeV2Tools(server, session);
  return tools.get('debug_cpp_object');
}

test('decodeBase64Strict accepts valid payloads and rejects malformed ones (N-3)', () => {
  assert.equal(decodeBase64Strict('aGVsbG8=').toString('utf8'), 'hello');
  assert.equal(decodeBase64Strict('aGVs bG8=').toString('utf8'), 'hello',
    'whitespace is normalized away before validation');
  assert.throws(() => decodeBase64Strict('abcde'), /malformed base64/,
    'a remainder of one after padding is malformed');
  assert.throws(() => decodeBase64Strict('ab$!'), /malformed base64/,
    'invalid characters are malformed');
  assert.throws(() => decodeBase64Strict('a==='), /malformed base64/,
    'more than two padding characters are malformed');
});

test('formatMemoryResult keeps the requested-byte bound on the shared strict path', () => {
  const exact = formatMemoryResult({ data: 'aGVsbG8=' }, 5);
  assert.equal(exact.hex, '68 65 6c 6c 6f');
  assert.throws(() => formatMemoryResult({ data: 'aGVsbG8=' }, 4),
    /exceeding the requested 4-byte bound/);
});

test('debug_cpp_object surfaces malformed adapter base64 instead of decoding silently (N-3)', async () => {
  for (const data of ['abcde', 'ab$!']) {
    const result = await cppObjectTool(mockCppObjectSession(data)).handler({ pointer: '0x7ffee1234560', bytes: 64 });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /malformed base64/i, `data=${data}`);
  }
});

test('debug_cpp_object decodes valid base64 memory end to end (N-3)', async () => {
  const result = await cppObjectTool(mockCppObjectSession('aGVsbG8=')).handler({ pointer: '0x7ffee1234560', bytes: 64 });
  assert.equal(result.isError, undefined);
  assert.equal(result.structuredContent.bytesRead, 5);
  assert.equal(result.structuredContent.hex, '68 65 6c 6c 6f');
});
