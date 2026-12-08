import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePostmortemSnapshot } from '../src/dap/postmortem-normalization.js';
import { analyzeRuntimeSnapshot } from '../src/diagnostics/analyze-snapshot.js';

function snapshot(overrides = {}) {
    return {
        frame: { name: 'main', line: 12, column: 3, instructionPointerReference: '0x1004', source: { path: '/proj/main.cpp' } },
        stopped: { reason: 'exception', description: 'Access violation' },
        exception: { exceptionId: 'EXCEPTION_ACCESS_VIOLATION', breakMode: 'unhandled' },
        locals: [],
        registers: [],
        disassembly: [],
        ...overrides,
    };
}

test('F-30: a raw string exception is normalized into a structured hinted description', () => {
    const out = normalizePostmortemSnapshot({ stopped: { description: 'SEH 0xc0000005' }, exception: 'raw crash text' });
    assert.equal(out.postmortem, true);
    assert.ok(out.exception !== null && typeof out.exception === 'object', 'a string exception becomes a structured object');
    assert.equal('0' in out.exception, false, 'no corrupt {0: ...} character spread');
    assert.equal(out.exception.description.startsWith('raw crash text'), true, 'the original text is preserved');
    assert.match(out.exception.description, /access violation/i, 'the crash-family hint is appended');
});

test('F-30: non-object, non-string exceptions are preserved without corruption', () => {
    const out = normalizePostmortemSnapshot({ stopped: { description: 'SEH 0xc0000005' }, exception: 5 });
    assert.equal(out.exception, 5, 'a number exception is preserved untouched instead of spreading to {}');
});

test('F-30: record exceptions keep the spread-and-hint behavior and stay idempotent', () => {
    const out = normalizePostmortemSnapshot({ stopped: { reason: 'exception', description: 'SEH 0xc0000005' }, exception: { exceptionId: 'c0000005' } });
    assert.match(out.exception.description, /access violation/i);
    assert.equal(out.exception.exceptionId, 'c0000005', 'the original exception fields survive the spread');
    const twice = normalizePostmortemSnapshot(out);
    assert.equal(twice.exception.description, out.exception.description, 'normalization is idempotent');
});

test('F-47: registers keep a guaranteed suspicious-value share when locals exhaust the budget', () => {
    const result = analyzeRuntimeSnapshot(snapshot({
        locals: Array.from({ length: 20 }, (_, index) => ({ name: `pointer${index}`, type: 'int*', value: '0x0' })),
        registers: Array.from({ length: 10 }, (_, index) => ({ name: `reg${index}`, value: '0x0' })),
    }));
    const locals = result.suspiciousValues.filter((item) => item.scope === 'local');
    const registers = result.suspiciousValues.filter((item) => item.scope === 'register');
    assert.equal(result.suspiciousValues.length, 16, 'the total snapshot budget is respected');
    assert.equal(locals.length, 8, 'locals are capped below the total budget');
    assert.equal(registers.length, 8, 'registers are no longer starved by a locals-heavy frame');
});

test('F-47: a breakpoint stop reports its stop reason instead of an empty hypothesis list', () => {
    const result = analyzeRuntimeSnapshot(snapshot({ stopped: { reason: 'breakpoint' }, exception: undefined }));
    assert.equal(result.classification.crashLikely, false);
    assert.ok(result.hypotheses.length > 0, 'non-crash stops must not return an empty hypothesis list');
    assert.equal(result.hypotheses[0].kind, 'non-crash-stop');
    assert.match(result.hypotheses[0].title, /breakpoint/i);
    assert.ok(result.hypotheses[0].evidence.some((entry) => /Stop reason: breakpoint/.test(entry)));
});

test('F-47: an unknown stop reason is explicitly marked as unrecognized', () => {
    const result = analyzeRuntimeSnapshot(snapshot({ stopped: { reason: 'gizmo' }, exception: undefined }));
    assert.equal(result.classification.category, 'unknown');
    assert.equal(result.hypotheses[0].kind, 'non-crash-stop');
    assert.match(result.hypotheses[0].title, /unrecognized/i);
    assert.ok(result.hypotheses[0].evidence.some((entry) => /Stop reason: gizmo/.test(entry)));
});