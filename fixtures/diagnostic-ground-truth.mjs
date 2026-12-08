// Ground-truth diagnostic fixtures for the evidence-first hypothesis checks
// (roadmap P2.09). Every snapshot below is modeled on real debugger output —
// MSVC/SEH exception text, GDB signal text, ASan report text and the poison
// patterns those toolchains actually print — so the analyzer is verified
// against known crash families without inventing frames, values or variables.
// Builders return fresh objects; callers may mutate them freely.

const FRAME = {
    name: 'Widget::draw',
    line: 42,
    column: 9,
    instructionPointerReference: '0x7ff6ab12',
    source: { path: 'C:/proj/widget.cpp', name: 'widget.cpp' },
};

function base(overrides = {}) {
    return {
        frame: { ...FRAME },
        stopped: { reason: 'exception', description: 'Access violation reading location 0x00000000' },
        exception: { exceptionId: 'EXCEPTION_ACCESS_VIOLATION', breakMode: 'unhandled', description: 'read access violation' },
        locals: [],
        registers: [],
        disassembly: [],
        ...overrides,
    };
}

// Null pointer dereference: classic MSVC SEH stop with a null `this` local.
export function nullPointerWindows() {
    return base({
        locals: [
            { name: 'this', type: 'Widget*', value: '0x00000000' },
            { name: 'index', type: 'int', value: '3' },
        ],
        registers: [{ name: 'rcx', value: '0x00000000' }],
    });
}

// Null pointer with register-only evidence: no null local, so the hypothesis
// stays a low-confidence conjecture instead of a confirmed cause.
export function nullPointerRegisterOnly() {
    return base({
        stopped: { reason: 'exception', description: 'Access violation reading location 0x00000018' },
        locals: [{ name: 'offset', type: 'size_t', value: '0x18' }],
        registers: [{ name: 'rax', value: '0x0' }],
    });
}

// Out-of-bounds access: access violation with valid-looking (non-null,
// non-poison) values — the fault address is base + offset past the array.
export function outOfBoundsAccess() {
    return base({
        stopped: { reason: 'exception', description: 'Access violation reading location 0x00007ff6d1234560' },
        locals: [
            { name: 'base', type: 'int*', value: '0x00007ff6d1230000' },
            { name: 'i', type: 'int', value: '1000' },
        ],
        registers: [{ name: 'rax', value: '0x00007ff6d1234560' }],
    });
}

// Use-after-free: MSVC freed-heap poison pattern in a pointer local.
export function useAfterFreePoison() {
    return base({
        stopped: { reason: 'exception', description: 'Access violation reading location 0xfeeefee0' },
        locals: [{ name: 'object', type: 'Widget*', value: '0xfeeefeee' }],
    });
}

// Uninitialized memory: MSVC stack poison pattern.
export function uninitializedPoison() {
    return base({
        locals: [{ name: 'handle', type: 'HWND*', value: '0xcdcdcdcd' }],
    });
}

// Stack exhaustion: GDB SIGSTKFLT stop.
export function stackOverflow() {
    return base({
        stopped: { reason: 'exception', description: 'Program received signal SIGSTKFLT, Stack overflow.' },
        exception: { exceptionId: 'SIGSTKFLT', breakMode: 'unhandled', description: 'Stack overflow' },
        locals: [{ name: 'depth', type: 'int', value: '65535' }],
    });
}

// Zero divisor: GDB SIGFPE stop.
export function divideByZero() {
    return base({
        stopped: { reason: 'exception', description: 'Program received signal SIGFPE, Arithmetic exception.' },
        exception: { exceptionId: 'SIGFPE', breakMode: 'unhandled', description: 'Arithmetic exception' },
        locals: [{ name: 'divisor', type: 'int', value: '0' }],
    });
}

// Explicit termination: MSVC assertion failure text.
export function assertionFailure() {
    return base({
        stopped: { reason: 'exception', description: 'Assertion failed: index < size, file widget.cpp, line 42' },
        exception: { exceptionId: 'EXCEPTION_ASSERTION', breakMode: 'userUnhandled', description: 'assertion failed' },
        locals: [{ name: 'index', type: 'int', value: '7' }, { name: 'size', type: 'int', value: '7' }],
    });
}

// Corrupted control flow: GDB SIGILL stop.
export function illegalInstruction() {
    return base({
        stopped: { reason: 'exception', description: 'Program received signal SIGILL, Illegal instruction.' },
        exception: { exceptionId: 'SIGILL', breakMode: 'unhandled', description: 'Illegal instruction' },
    });
}

// Heap corruption: glibc double-free diagnostic text.
export function heapDoubleFree() {
    return base({
        stopped: { reason: 'exception', description: 'free(): double free or corruption (fasttop)' },
        exception: { exceptionId: 'SIGABRT', breakMode: 'unhandled', description: 'double free or corruption' },
    });
}

// Sanitizer-confirmed use-after-free: ASan report text (UAF with sanitizer).
export function asanUseAfterFree() {
    return base({
        stopped: { reason: 'exception', description: 'ERROR: AddressSanitizer: heap-use-after-free on address 0x603000000070' },
        exception: { exceptionId: 'SIGSEGV', breakMode: 'unhandled', description: 'heap-use-after-free' },
    });
}

// Unhandled C++ exception without a crash-family keyword: the debugger
// reported an exception, so reported-exception (high) is the honest answer.
export function unhandledCppException() {
    return base({
        stopped: { reason: 'exception', description: 'Unhandled exception at 0x00007ff6abcdef (app.exe): 0xE06D7363 (Microsoft C++ exception)' },
        exception: { exceptionId: '0xE06D7363', breakMode: 'userUnhandled', description: 'Microsoft C++ exception: std::runtime_error' },
    });
}

// First-chance exception: break mode 'always' proves nothing about fatality.
export function firstChanceException() {
    return base({
        stopped: { reason: 'exception', description: 'First-chance exception at 0x00007ff6abcdef (app.exe): Microsoft C++ exception: std::runtime_error' },
        exception: { exceptionId: '0xE06D7363', breakMode: 'always', description: 'Microsoft C++ exception: std::runtime_error' },
    });
}

// Exception stop with no exception object and no break mode: fatality is
// unknown, so the analyzer must not claim a crash — it reports the unproven
// break mode instead.
export function exceptionStopNoBreakMode() {
    return base({
        stopped: { reason: 'exception', description: undefined },
        exception: undefined,
    });
}

// Hang evidence: one busy-loop thread running project code, nothing blocked.
export function busyLoopThreads() {
    return [
        {
            thread: { id: 1, name: 'worker' },
            stack: [{ name: 'compute', source: { path: '/myproject/loop.cpp' }, line: 12 }],
            variableFrames: [],
        },
    ];
}

// Hang evidence: every thread blocked in a recognized I/O wait.
export function ioWaitThreads() {
    return [
        {
            thread: { id: 1, name: 'accept' },
            stack: [{ name: 'accept', source: { path: '/myproject/server.cpp' }, line: 30 }],
            variableFrames: [],
        },
        {
            thread: { id: 2, name: 'poll' },
            stack: [{ name: 'epoll_wait', source: { path: '/myproject/server.cpp' }, line: 55 }],
            variableFrames: [],
        },
    ];
}

// Hang evidence: two threads blocked in strong lock waits with distinct mutex
// addresses — a deadlock candidate even without pointer-sharing evidence.
export function mutexDeadlockThreads() {
    return [1, 2].map((id) => ({
        thread: { id, name: `worker-${id}` },
        stack: [
            { name: 'pthread_mutex_lock' },
            { name: 'handle', source: { path: '/myproject/work.cpp' }, line: 10 },
        ],
        variableFrames: [
            {
                frameIndex: 1,
                frame: { name: 'handle' },
                variables: [{ name: 'mutex', type: 'pthread_mutex_t*', value: id === 1 ? '0xabc100' : '0xabc200' }],
            },
        ],
    }));
}

// Hang evidence: a null pointer observation must land in nullLike, not in the
// shared-address groups.
export function nullPointerHangThread() {
    return [
        {
            thread: { id: 1, name: 'main' },
            stack: [{ name: 'process', source: { path: '/myproject/work.cpp' }, line: 8 }],
            variableFrames: [
                {
                    frameIndex: 0,
                    frame: { name: 'process' },
                    variables: [{ name: 'queue', type: 'Node*', value: '0x0' }],
                },
            ],
        },
    ];
}