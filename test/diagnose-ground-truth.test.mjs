// Roadmap P2.09 — evidence-first ground truth: every known crash family and
// hang pattern gets a fixture-based test that pins the hypothesis kind, the
// confidence level (confirmed cause vs. conjecture) and the no-invented-data
// contract. Fixtures live in fixtures/diagnostic-ground-truth.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRuntimeSnapshot } from '../src/diagnostics/analyze-snapshot.js';
import { analyzeHang } from '../src/diagnostics/hang-analysis.js';
import {
    nullPointerWindows,
    nullPointerRegisterOnly,
    outOfBoundsAccess,
    useAfterFreePoison,
    uninitializedPoison,
    stackOverflow,
    divideByZero,
    assertionFailure,
    illegalInstruction,
    heapDoubleFree,
    asanUseAfterFree,
    unhandledCppException,
    firstChanceException,
    exceptionStopNoBreakMode,
    busyLoopThreads,
    ioWaitThreads,
    mutexDeadlockThreads,
    nullPointerHangThread,
} from '../fixtures/diagnostic-ground-truth.mjs';

test('null pointer (MSVC SEH with null this local) yields null-dereference at medium confidence', () => {
    const result = analyzeRuntimeSnapshot(nullPointerWindows());
    assert.equal(result.classification.category, 'access-violation');
    assert.equal(result.classification.crashLikely, true);
    const hypothesis = result.hypotheses.find((item) => item.kind === 'null-dereference');
    assert.ok(hypothesis, 'null-dereference hypothesis expected');
    assert.equal(hypothesis.confidence, 'medium', 'a null local is suggestive, not proof');
    assert.ok(hypothesis.evidence.some((entry) => entry === 'local this = 0x00000000'), 'evidence quotes the real fixture value');
    assert.ok(!hypothesis.evidence.some((entry) => entry.includes('index')), 'unrelated locals are not promoted to evidence');
});

test('null pointer with register-only evidence stays a low-confidence conjecture', () => {
    const result = analyzeRuntimeSnapshot(nullPointerRegisterOnly());
    const hypothesis = result.hypotheses.find((item) => item.kind === 'null-dereference');
    assert.ok(hypothesis, 'null-dereference hypothesis expected');
    assert.equal(hypothesis.confidence, 'low', 'register-only null evidence must not outrank local evidence');
    assert.ok(hypothesis.evidence.some((entry) => entry === 'register rax = 0x0'));
});

test('out-of-bounds access without null/poison evidence yields invalid-memory-access as a conjecture', () => {
    const result = analyzeRuntimeSnapshot(outOfBoundsAccess());
    assert.equal(result.classification.category, 'access-violation');
    const kinds = result.hypotheses.map((item) => item.kind);
    assert.deepEqual(kinds, ['invalid-memory-access'], 'no null or poison evidence, so no stronger hypothesis');
    assert.equal(result.hypotheses[0].confidence, 'medium');
});

test('use-after-free poison pattern yields invalid-lifetime at high confidence', () => {
    for (const builder of [useAfterFreePoison, uninitializedPoison]) {
        const result = analyzeRuntimeSnapshot(builder());
        const hypothesis = result.hypotheses.find((item) => item.kind === 'invalid-lifetime');
        assert.ok(hypothesis, `${builder.name}: invalid-lifetime hypothesis expected`);
        assert.equal(hypothesis.confidence, 'high', 'allocator poison is confirmed evidence');
        assert.ok(hypothesis.evidence.some((entry) => /0x[0-9a-f]{8}/i.test(entry)), 'evidence quotes the poison value');
    }
});

test('stack overflow (SIGSTKFLT) yields stack-exhaustion at high confidence', () => {
    const result = analyzeRuntimeSnapshot(stackOverflow());
    assert.equal(result.classification.category, 'stack-overflow');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['stack-exhaustion']);
    assert.equal(result.hypotheses[0].confidence, 'high');
});

test('divide by zero (SIGFPE) yields zero-divisor at high confidence', () => {
    const result = analyzeRuntimeSnapshot(divideByZero());
    assert.equal(result.classification.category, 'divide-by-zero');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['zero-divisor']);
    assert.equal(result.hypotheses[0].confidence, 'high');
});

test('assertion failure yields explicit-termination at high confidence', () => {
    const result = analyzeRuntimeSnapshot(assertionFailure());
    assert.equal(result.classification.category, 'abort-or-assert');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['explicit-termination']);
    assert.equal(result.hypotheses[0].confidence, 'high');
});

test('illegal instruction (SIGILL) yields bad-control-flow at medium confidence', () => {
    const result = analyzeRuntimeSnapshot(illegalInstruction());
    assert.equal(result.classification.category, 'illegal-instruction');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['bad-control-flow']);
    assert.equal(result.hypotheses[0].confidence, 'medium', 'corrupted control flow is inferred, not proven');
});

test('glibc double-free text yields heap-corruption at high confidence', () => {
    const result = analyzeRuntimeSnapshot(heapDoubleFree());
    assert.equal(result.classification.category, 'heap-corruption');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['heap-corruption']);
    assert.equal(result.hypotheses[0].confidence, 'high');
});

test('ASan heap-use-after-free report yields heap-corruption (sanitizer-confirmed UAF)', () => {
    const result = analyzeRuntimeSnapshot(asanUseAfterFree());
    assert.equal(result.classification.category, 'heap-corruption');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['heap-corruption']);
    assert.equal(result.hypotheses[0].confidence, 'high');
});

test('unhandled C++ exception without crash keyword yields reported-exception at high confidence', () => {
    const result = analyzeRuntimeSnapshot(unhandledCppException());
    assert.equal(result.classification.crashLikely, true);
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['reported-exception']);
    assert.equal(result.hypotheses[0].confidence, 'high');
    assert.ok(result.hypotheses[0].evidence.some((entry) => entry.includes('0xE06D7363')), 'the reported exception id is quoted');
});

test('first-chance exception is not asserted as a crash and returns exactly one hypothesis', () => {
    const result = analyzeRuntimeSnapshot(firstChanceException());
    assert.equal(result.classification.crashLikely, false);
    assert.equal(result.hypotheses.length, 1);
    assert.equal(result.hypotheses[0].kind, 'first-chance-or-configured-exception');
});

test('exception stop without break-mode evidence is not asserted fatal (unknown break mode stays explicit)', () => {
    const result = analyzeRuntimeSnapshot(exceptionStopNoBreakMode());
    assert.equal(result.classification.crashLikely, false, 'an unknown break mode never proves fatality');
    assert.deepEqual(result.hypotheses.map((item) => item.kind), ['first-chance-or-configured-exception']);
    assert.ok(result.hypotheses[0].evidence.some((entry) => /break mode: unknown/i.test(entry)), 'the unknown break mode is reported, not guessed');
});

test('confirmed causes outrank conjectures: poison high > null local medium > null register low', () => {
    const poison = analyzeRuntimeSnapshot(useAfterFreePoison()).hypotheses[0];
    const nullLocal = analyzeRuntimeSnapshot(nullPointerWindows()).hypotheses[0];
    const nullRegister = analyzeRuntimeSnapshot(nullPointerRegisterOnly()).hypotheses[0];
    const rank = { high: 2, medium: 1, low: 0 };
    assert.ok(rank[poison.confidence] > rank[nullLocal.confidence], 'poison evidence outranks a null local');
    assert.ok(rank[nullLocal.confidence] > rank[nullRegister.confidence], 'a null local outranks register-only null');
});

test('hypotheses quote only fixture data; faultLocation mirrors the fixture frame exactly', () => {
    const result = analyzeRuntimeSnapshot(nullPointerWindows());
    assert.deepEqual(result.faultLocation, {
        function: 'Widget::draw',
        sourcePath: 'C:/proj/widget.cpp',
        sourceName: 'widget.cpp',
        line: 42,
        column: 9,
        instructionPointerReference: '0x7ff6ab12',
    });
    const text = JSON.stringify(result.hypotheses);
    assert.ok(text.includes('Widget::draw'), 'the real frame name appears');
    assert.ok(text.includes('0x00000000'), 'the real value appears');
    assert.ok(!/invented|unknown frame/i.test(text), 'no invented frame language');
    assert.equal(result.sourceDisassembly.currentInstruction, undefined, 'no instruction is invented without disassembly');
});

test('busy-loop hang: runnable project thread without wait primitives is no-deadlock-signal with a livelock hint', () => {
    const result = analyzeHang(busyLoopThreads(), { projectRoots: ['/myproject'] });
    assert.equal(result.classification, 'no-deadlock-signal');
    assert.equal(result.confidence, 'low');
    assert.equal(result.allThreadTriage[0].wait.kind, 'running-user-code');
    assert.ok(result.nextActions.some((action) => /busy-loop|livelock/i.test(action)), 'busy-loop follow-up is suggested');
});

test('thread hang: all threads in I/O waits classify as io-wait at high confidence', () => {
    const result = analyzeHang(ioWaitThreads(), { projectRoots: ['/myproject'] });
    assert.equal(result.classification, 'io-wait');
    assert.equal(result.confidence, 'high');
    assert.deepEqual(result.allThreadTriage.map((item) => item.wait.kind), ['io', 'io']);
    assert.deepEqual(result.deadlock.blockedThreadIds, [1, 2]);
});

test('deadlock candidate: two strong lock waits without pointer sharing, cycle never claimed as proven', () => {
    const result = analyzeHang(mutexDeadlockThreads(), { projectRoots: ['/myproject'] });
    assert.equal(result.classification, 'deadlock-candidate');
    assert.equal(result.confidence, 'medium');
    assert.equal(result.deadlock.cycleProven, false, 'stack waits alone never prove a cycle');
    assert.deepEqual(result.deadlock.blockedThreadIds, [1, 2]);
    assert.ok(result.nextActions.some((action) => /confirm which thread owns/i.test(action)));
});

test('null pointer hang observation lands in nullLike, not in shared-address groups', () => {
    const result = analyzeHang(nullPointerHangThread(), { projectRoots: ['/myproject'] });
    assert.equal(result.pointerProvenance.groups.length, 0);
    assert.equal(result.pointerProvenance.nullLike.length, 1);
    assert.equal(result.pointerProvenance.nullLike[0].address, '0x0');
    assert.equal(result.pointerProvenance.nullLike[0].variableName, 'queue');
});