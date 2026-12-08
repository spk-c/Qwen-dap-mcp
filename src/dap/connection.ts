import { spawn } from 'node:child_process';
import type { ChildProcess, ChildProcessWithoutNullStreams } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { statSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import type { DebugProtocol } from '@vscode/debugprotocol';
import { resolveExistingDirectory } from '../local-path.js';
import { logger } from '../logger.js';
import { DapError, DapRequestError, DapTimeoutError, spawnFailureHint } from './errors.js';
import { currentDapOperationContext } from './operation-context.js';
import { createDapRequestPolicy, resolveDapPolicyMode, } from './request-policy.js';
import type { DapPolicyDecision, DapRequestContext } from './request-policy.js';
type RequestPolicy = (request: DapRequestContext) => DapPolicyDecision | Promise<DapPolicyDecision>;
type PendingRequest = {
    command: string;
    generation: number;
    resolve: (response: DebugProtocol.Response) => void;
    reject: (reason?: unknown) => void;
    timer: ReturnType<typeof setTimeout>;
    cleanup: () => void;
};
type RecentEvent = { seq: number; receivedAt: string; event: string; body?: DebugProtocol.Event['body'] };
type ReverseRequestRecord = { receivedAt: string; command: string; arguments?: unknown };
type StartOptions = { command: string; args?: string[]; cwd?: string; env?: NodeJS.ProcessEnv };

const HEADER_SEPARATOR = Buffer.from('\r\n\r\n');
const MAX_EVENT_HISTORY = 200;
const MAX_HEADER_BYTES = 64 * 1024;
const MAX_DAP_PAYLOAD_BYTES = 16 * 1024 * 1024;
const MAX_STDERR_LINE_CHARS = 4096;
const TERMINATE_GRACE_MS = 1_000;
const KILL_GRACE_MS = 2_000;
// glibc >= 2.24 posix_spawn() returns success even when the exec fails; the
// child then exits 127 within a tick. Confirm the child is still alive for
// this window before start() resolves so a silent exec failure rejects.
// On Windows, process startup and exit notification can exceed 50 ms under
// CI load. Allow extra time there without slowing POSIX adapter startup.
const SPAWN_CONFIRM_WINDOW_MS = process.platform === 'win32' ? 250 : 50;
function childHasExited(child: ChildProcess): boolean {
    return child.exitCode !== null || child.signalCode !== null;
}
function isPromiseLike<T>(value: T | Promise<T>): value is Promise<T> {
    return typeof (value as Promise<T>).then === 'function';
}
function waitForChildExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
    if (childHasExited(child))
        return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (exited: boolean) => {
            if (settled)
                return;
            settled = true;
            clearTimeout(timer);
            child.off('exit', onExit);
            resolve(exited);
        };
        const onExit = () => finish(true);
        const timer = setTimeout(() => finish(childHasExited(child)), timeoutMs);
        child.once('exit', onExit);
    });
}
const JAVASCRIPT_ADAPTER_EXTENSIONS = new Set(['.mjs', '.cjs', '.js']);
function isJavaScriptAdapterFile(command: string, cwd?: string): boolean {
    if (!JAVASCRIPT_ADAPTER_EXTENSIONS.has(extname(command).toLowerCase()))
        return false;
    try {
        // The spawn runs in `cwd`, so a relative adapter path must be
        // checked there instead of against process.cwd().
        return statSync(cwd ? resolve(cwd, command) : command).isFile();
    }
    catch {
        return false;
    }
}
export class DapConnection extends EventEmitter {
    child?: ChildProcessWithoutNullStreams;
    buffer = Buffer.alloc(0);
    nextSeq = 1;
    // Monotonic across adapter restarts so event-history diffs stay valid
    // even after start() clears eventHistory.
    nextEventSeq = 1;
    transportGeneration = 0;
    pending = new Map<number, PendingRequest>();
    eventHistory: RecentEvent[] = [];
    // Sticky terminal marker: the bounded event history can trim an
    // exited/terminated event away during an output flood, but sampling
    // loops must still see that the target ended.
    lastTerminalEvent?: { seq: number; event: 'exited' | 'terminated'; exitCode?: number };
    reverseRequestHistory: ReverseRequestRecord[] = [];
    stderrLines: string[] = [];
    // Events emitted during the spawn-confirm window are replayed to
    // waitForEvent callers that register after start() resolves, so a fast
    // adapter event is not lost across the confirm delay.
    private startSettled = true;
    private readonly startupWindow: RecentEvent[] = [];
    requestPolicy: RequestPolicy;
    constructor(options: {
        requestPolicy?: RequestPolicy;
        policyMode?: string;
    } = {}) {
        super();
        this.requestPolicy = options.requestPolicy
            ?? createDapRequestPolicy(options.policyMode ?? resolveDapPolicyMode());
    }
    /** Replace the transport policy used for future outgoing DAP requests. */
    setRequestPolicy(policy: RequestPolicy): void {
        this.requestPolicy = policy;
    }
    get isRunning() {
        return Boolean(this.child && !childHasExited(this.child));
    }
    get pid() {
        return this.child?.pid;
    }
    get generation() {
        return this.transportGeneration;
    }
    get recentReverseRequests() {
        return this.reverseRequestHistory;
    }
    get recentEvents() {
        return this.eventHistory;
    }
    get latestTerminalEvent() {
        return this.lastTerminalEvent;
    }
    get recentStderr() {
        return this.stderrLines;
    }
    async start(options: StartOptions) {
        if (this.isRunning) {
            throw new DapError('A DAP adapter is already running');
        }
        const cwd = options.cwd
            ? resolveExistingDirectory(options.cwd, 'DAP adapter working directory')
            : undefined;
        logger.debug('Starting DAP adapter', { command: options.command, ...(cwd ? { cwd } : {}) });
        this.rejectAll(new DapError('DAP adapter session replaced'));
        this.transportGeneration += 1;
        this.child = undefined;
        this.buffer = Buffer.alloc(0);
        this.nextSeq = 1;
        this.eventHistory.length = 0;
        this.lastTerminalEvent = undefined;
        this.reverseRequestHistory.length = 0;
        this.stderrLines.length = 0;
        this.startSettled = false;
        this.startupWindow.length = 0;
        // Windows raises EFTYPE when spawning a .mjs/.js file directly and
        // POSIX does not guarantee the executable bit, so run JavaScript
        // adapters through the current Node runtime instead.
        let command = options.command;
        let args = options.args ?? [];
        if (isJavaScriptAdapterFile(command, cwd)) {
            command = process.execPath;
            args = [options.command, ...args];
        }
        let child: ChildProcessWithoutNullStreams;
        try {
            child = spawn(command, args, {
                cwd,
                env: { ...process.env, ...(options.env ?? {}) },
                stdio: ['pipe', 'pipe', 'pipe'],
                shell: false,
                windowsHide: true,
            });
        }
        catch (error) {
            // Windows raises EFTYPE (bad exe format / wrong architecture)
            // synchronously from spawn(); normalize it into a DapError like
            // the asynchronous 'error' events below.
            const hint = spawnFailureHint(error);
            throw new DapError(`Failed to start DAP adapter '${options.command}': ${(error as Error).message}${hint ? `. ${hint}` : ''}`, { cause: error });
        }
        this.child = child;
        const isCurrentChild = () => this.child === child;
        child.stdout.on('data', (chunk) => {
            if (!isCurrentChild())
                return;
            this.onStdout(chunk);
        });
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk) => {
            if (!isCurrentChild())
                return;
            this.captureStderr(chunk);
        });
        // Without this listener a broken stdout pipe raises an unhandled stream
        // 'error' event and crashes the server; retire the transport instead.
        child.stdout.on('error', (error) => {
            if (!isCurrentChild())
                return;
            logger.warn('DAP adapter stdout error', { pid: child.pid, error });
            this.failProtocol(new DapError(`DAP adapter stdout error: ${error.message}`, { cause: error }));
        });
        child.stdin.on('error', (error) => {
            if (!isCurrentChild())
                return;
            const dapError = new DapError(`DAP adapter stdin error: ${error.message}`, { cause: error });
            logger.warn('DAP adapter stdin error', { pid: child.pid, error: dapError });
            this.rejectAll(dapError);
            this.emit('adapterError', dapError);
        });
        // A stdin pipe that breaks while the adapter stays alive would otherwise
        // let every later request time out individually; surface it once here.
        child.stdin.on('close', () => {
            if (!isCurrentChild())
                return;
            const dapError = new DapError('DAP adapter stdin closed unexpectedly');
            logger.warn('DAP adapter stdin closed', { pid: child.pid });
            this.rejectAll(dapError);
            this.emit('adapterError', dapError);
        });
        child.on('error', (error) => {
            if (!isCurrentChild()) {
                logger.debug('Ignoring error from retired DAP adapter', { pid: child.pid, error });
                return;
            }
            logger.error('DAP adapter process error', { command: options.command, error });
            const dapError = new DapError(`DAP adapter process error: ${error.message}`, { cause: error });
            this.rejectAll(dapError);
            this.emit('adapterError', dapError);
        });
        child.on('exit', (code, signal) => {
            if (!isCurrentChild()) {
                logger.debug('Ignoring exit from retired DAP adapter', { pid: child.pid, code, signal });
                return;
            }
            logger.info('DAP adapter exited', { pid: child.pid, code, signal });
            const detail = signal ? `signal ${signal}` : `exit code ${String(code)}`;
            this.transportGeneration += 1;
            this.rejectAll(new DapError(`DAP adapter exited with ${detail}`));
            this.child = undefined;
            this.emit('adapterExit', { code, signal });
        });
        await new Promise<void>((resolve, reject) => {
            let settled = false;
            let confirmTimer: ReturnType<typeof setTimeout> | undefined;
            const cleanup = () => {
                if (confirmTimer !== undefined)
                    clearTimeout(confirmTimer);
                child.off('spawn', onSpawn);
                child.off('error', onError);
                child.off('exit', onEarlyExit);
            };
            const settleWith = (act: () => void) => {
                if (settled)
                    return;
                settled = true;
                this.startSettled = true;
                cleanup();
                act();
            };
            const failStart = (message: string, cause?: unknown) => {
                settleWith(() => {
                    if (this.child === child)
                        this.child = undefined;
                    reject(new DapError(`Failed to start DAP adapter '${options.command}': ${message}`, { cause }));
                });
            };
            const onSpawn = () => {
                if (settled)
                    return;
                // Confirm the child is still alive before resolving: a silent
                // exec failure shows up as an immediate exit(127) one tick
                // later, after 'spawn' has already fired.
                confirmTimer = setTimeout(() => {
                    if (settled)
                        return;
                    if (childHasExited(child)) {
                        failStart(child.exitCode === 127
                            ? 'the adapter exited immediately with code 127; it is not a valid executable for this platform'
                            : `the adapter exited during startup (${child.signalCode !== null ? `signal ${String(child.signalCode)}` : `exit code ${String(child.exitCode)}`})`);
                        return;
                    }
                    settleWith(() => {
                        logger.info('DAP adapter started', {
                            pid: child.pid,
                            command: options.command,
                            ...(cwd ? { cwd } : {}),
                        });
                        resolve();
                    });
                }, SPAWN_CONFIRM_WINDOW_MS);
            };
            const onEarlyExit = (code: number | null, signal: string | null) => {
                if (settled)
                    return;
                if (code === 127) {
                    failStart('the adapter exited immediately with code 127; it is not a valid executable for this platform');
                }
                else {
                    const detail = signal !== null ? `signal ${signal}` : `exit code ${String(code)}`;
                    failStart(`the adapter exited during startup (${detail})`);
                }
            };
            const onError = (error: Error) => {
                const hint = spawnFailureHint(error);
                failStart(`${error.message}${hint ? `. ${hint}` : ''}`, error);
            };
            child.once('spawn', onSpawn);
            child.once('error', onError);
            child.once('exit', onEarlyExit);
        });
    }
    async stop() {
        const child = this.child;
        if (!child)
            return;
        this.transportGeneration += 1;
        this.rejectAll(new DapError('DAP adapter stopped'));
        if (!childHasExited(child)) {
            logger.debug('Stopping DAP adapter', { pid: child.pid });
            if (!child.killed)
                child.kill();
            const exitedNormally = await waitForChildExit(child, TERMINATE_GRACE_MS);
            if (!exitedNormally && !childHasExited(child)) {
                logger.warn('DAP adapter did not exit after termination signal; escalating', { pid: child.pid });
                child.kill('SIGKILL');
                const exitedAfterKill = await waitForChildExit(child, KILL_GRACE_MS);
                if (!exitedAfterKill && !childHasExited(child)) {
                    logger.error('DAP adapter still has not reported exit after SIGKILL', { pid: child.pid });
                }
            }
        }
        if (this.child === child) {
            this.child = undefined;
            this.emit('adapterExit', { code: child.exitCode, signal: child.signalCode, forcedStop: true });
        }
    }
    async sendRequest(command: string, args?: unknown, timeoutMs = 15_000): Promise<DebugProtocol.Response> {
        const authorizedChild = this.child;
        const authorizedGeneration = this.transportGeneration;
        const operation = currentDapOperationContext();
        operation?.throwIfAborted();
        let decision;
        try {
            const policyResult = this.requestPolicy({ command, ...(args === undefined ? {} : { args }) });
            decision = isPromiseLike(policyResult) ? await policyResult : policyResult;
        }
        catch (error) {
            throw new DapError(`DAP request policy failed closed for '${command}'`, {
                cause: error instanceof Error ? error : undefined,
            });
        }
        operation?.throwIfAborted();
        if (this.child !== authorizedChild || this.transportGeneration !== authorizedGeneration) {
            throw new DapError(`DAP adapter changed while authorizing '${command}'; retry against the current session.`);
        }
        if (!decision || decision.allow !== true) {
            logger.warn('Blocked outgoing DAP request by policy', { command, reason: decision.reason });
            throw new DapError(`DAP request '${command}' blocked by policy: ${decision.reason}`);
        }
        const child = this.child;
        if (!child || !this.isRunning) {
            throw new DapError('DAP adapter is not running');
        }
        const seq = this.nextSeq++;
        const generation = this.transportGeneration;
        const effectiveTimeoutMs = operation?.remainingMs(timeoutMs) ?? timeoutMs;
        const request = {
            seq,
            type: 'request',
            command,
            ...(args === undefined ? {} : { arguments: args }),
        };
        return new Promise<DebugProtocol.Response>((resolve, reject) => {
            let abortHandler: (() => void) | undefined;
            const cleanup = () => {
                clearTimeout(timer);
                if (abortHandler && operation)
                    operation.signal.removeEventListener('abort', abortHandler);
            };
            const rejectPending = (error: Error) => {
                const pending = this.pending.get(seq);
                if (!pending || pending.generation !== generation)
                    return;
                this.pending.delete(seq);
                cleanup();
                reject(error);
            };
            const timer = setTimeout(() => {
                rejectPending(new DapTimeoutError(`response to '${command}'`, effectiveTimeoutMs));
            }, effectiveTimeoutMs);
            this.pending.set(seq, { command, generation, resolve, reject, timer, cleanup });
            if (operation) {
                abortHandler = () => {
                    rejectPending(new DapError(`DAP request '${command}' cancelled by ${operation.label}`));
                };
                operation.signal.addEventListener('abort', abortHandler, { once: true });
                if (operation.signal.aborted) {
                    abortHandler();
                    return;
                }
            }
            try {
                this.writeMessage(request);
            }
            catch (error) {
                rejectPending(error instanceof Error ? error : new DapError(String(error)));
            }
        });
    }
    waitForEvent(eventName: string, timeoutMs = 15_000, predicate?: (event: DebugProtocol.Event) => boolean, includeRecent = false, signal?: AbortSignal): Promise<DebugProtocol.Event> {
        const operation = currentDapOperationContext();
        operation?.throwIfAborted();
        const effectiveTimeoutMs = operation?.remainingMs(timeoutMs) ?? timeoutMs;
        return new Promise<DebugProtocol.Event>((resolve, reject) => {
            const eventKey = `event:${eventName}`;
            const handler = (event: DebugProtocol.Event) => {
                if (predicate && !predicate(event))
                    return;
                cleanup();
                resolve(event);
            };
            const onAdapterExit = () => {
                cleanup();
                reject(new DapError(`DAP adapter exited while waiting for event '${eventName}'`));
            };
            const onAdapterError = (error: unknown) => {
                cleanup();
                reject(error instanceof Error
                    ? error
                    : new DapError(`DAP adapter failed while waiting for event '${eventName}'`));
            };
            const onAbort = () => {
                cleanup();
                reject(new DapError(`DAP event wait '${eventName}' cancelled${operation ? ` by ${operation.label}` : ''}`));
            };
            const timer = setTimeout(() => {
                cleanup();
                reject(new DapTimeoutError(`DAP event '${eventName}'`, effectiveTimeoutMs));
            }, effectiveTimeoutMs);
            const cleanup = () => {
                clearTimeout(timer);
                this.off(eventKey, handler);
                this.off('adapterExit', onAdapterExit);
                this.off('adapterError', onAdapterError);
                operation?.signal.removeEventListener('abort', onAbort);
                signal?.removeEventListener('abort', onAbort);
            };
            this.on(eventKey, handler);
            this.on('adapterExit', onAdapterExit);
            this.on('adapterError', onAdapterError);
            operation?.signal.addEventListener('abort', onAbort, { once: true });
            signal?.addEventListener('abort', onAbort, { once: true });
            if (operation?.signal.aborted || signal?.aborted) {
                onAbort();
                return;
            }
            // Replay events emitted during the spawn-confirm window: they
            // arrived before most callers register their listener, because
            // start() only resolves once the child proved to stay alive.
            if (this.startupWindow.length > 0) {
                const buffered = [...this.startupWindow].reverse().find((record) => {
                    if (record.event !== eventName)
                        return false;
                    const candidate = {
                        seq: 0,
                        type: 'event',
                        event: record.event,
                        ...(record.body === undefined ? {} : { body: record.body }),
                    };
                    return !predicate || predicate(candidate);
                });
                if (buffered) {
                    handler({
                        seq: 0,
                        type: 'event',
                        event: buffered.event,
                        ...(buffered.body === undefined ? {} : { body: buffered.body }),
                    });
                    return;
                }
            }
            if (includeRecent) {
                const recent = [...this.eventHistory].reverse().find((record) => {
                    if (record.event !== eventName)
                        return false;
                    const candidate = {
                        seq: 0,
                        type: 'event',
                        event: record.event,
                        ...(record.body === undefined ? {} : { body: record.body }),
                    };
                    return !predicate || predicate(candidate);
                });
                if (recent) {
                    handler({
                        seq: 0,
                        type: 'event',
                        event: recent.event,
                        ...(recent.body === undefined ? {} : { body: recent.body }),
                    });
                }
            }
        });
    }
    writeMessage(message: unknown): void {
        const child = this.child;
        if (!child || !this.isRunning) {
            throw new DapError('DAP adapter is not running');
        }
        const payload = Buffer.from(JSON.stringify(message), 'utf8');
        if (payload.length > MAX_DAP_PAYLOAD_BYTES)
            throw new DapError('Outgoing DAP payload exceeds the 16 MiB limit.');
        if (child.stdin.writableNeedDrain)
            throw new DapError('DAP adapter stdin is backpressured; refusing to queue another command.');
        const header = Buffer.from(`Content-Length: ${payload.length}\r\n\r\n`, 'ascii');
        child.stdin.write(Buffer.concat([header, payload]));
    }
    onStdout(chunk: Buffer): void {
        // Process bounded slices instead of buffering an entire stdout burst.
        for (let offset = 0; offset < chunk.length; offset += 64 * 1024) {
            const piece = chunk.subarray(offset, offset + 64 * 1024);
            if (this.buffer.length + piece.length > MAX_DAP_PAYLOAD_BYTES + MAX_HEADER_BYTES + HEADER_SEPARATOR.length) {
                this.failProtocol(new DapError('DAP frame exceeded the maximum buffered payload size'));
                return;
            }
            this.buffer = Buffer.concat([this.buffer, piece]);
            while (true) {
            const headerEnd = this.buffer.indexOf(HEADER_SEPARATOR);
            if (headerEnd < 0) {
                if (this.buffer.length > MAX_HEADER_BYTES) {
                    const error = new DapError(`DAP header exceeded ${MAX_HEADER_BYTES} bytes without a terminator`);
                    this.failProtocol(error);
                    return;
                }
                break;
            }
            if (headerEnd > MAX_HEADER_BYTES) {
                const error = new DapError(`DAP header exceeded ${MAX_HEADER_BYTES} bytes before its terminator`);
                this.failProtocol(error);
                return;
            }
            const headerText = this.buffer.subarray(0, headerEnd).toString('ascii');
            const lengthMatches = [...headerText.matchAll(/(?:^|\r\n)Content-Length:\s*(\d+)\s*(?=\r\n|$)/gi)];
            const contentLengthText = lengthMatches[0]?.[1];
            if (!contentLengthText || lengthMatches.length !== 1) {
                const error = new DapError(lengthMatches.length > 1
                    ? 'Invalid DAP header: multiple Content-Length fields are not allowed'
                    : `Invalid DAP header: ${headerText.slice(0, 500)}`);
                this.failProtocol(error);
                return;
            }
            const contentLength = Number.parseInt(contentLengthText, 10);
            if (!Number.isSafeInteger(contentLength) || contentLength < 0 || contentLength > MAX_DAP_PAYLOAD_BYTES) {
                const error = new DapError(`DAP Content-Length ${contentLengthText} exceeds the ${MAX_DAP_PAYLOAD_BYTES}-byte safety limit`);
                this.failProtocol(error);
                return;
            }
            const payloadStart = headerEnd + HEADER_SEPARATOR.length;
            const payloadEnd = payloadStart + contentLength;
            if (this.buffer.length < payloadEnd)
                break;
            const payload = this.buffer.subarray(payloadStart, payloadEnd).toString('utf8');
            this.buffer = this.buffer.subarray(payloadEnd);
            let message;
            try {
                message = JSON.parse(payload);
            }
            catch (error) {
                const protocolError = new DapError(`Failed to parse DAP JSON payload: ${payload.slice(0, 500)}`, {
                    cause: error instanceof Error ? error : undefined,
                });
                this.failProtocol(protocolError);
                return;
            }
            try {
                this.handleMessage(message);
            }
            catch (error) {
                const protocolError = error instanceof DapError
                    ? error
                    : new DapError(`Failed to handle DAP message type '${String(message?.type)}'`, {
                        cause: error instanceof Error ? error : undefined,
                    });
                this.failProtocol(protocolError);
                return;
            }
            }
        }
    }
    handleMessage(message: (DebugProtocol.Response & { type: 'response' }) | (DebugProtocol.Event & { type: 'event' }) | (DebugProtocol.Request & { type: 'request' })) {
        if (message === null || typeof message !== 'object' || Array.isArray(message)
            || !['response', 'event', 'request'].includes(message.type)) {
            throw new DapError('Invalid DAP message envelope: expected a response, event, or reverse request object.');
        }
        if (message.type === 'response') {
            if (!Number.isSafeInteger(message.request_seq) || message.request_seq < 1
                || typeof message.command !== 'string' || typeof message.success !== 'boolean') {
                throw new DapError('Invalid DAP response envelope.');
            }
            const response = message;
            const pending = this.pending.get(response.request_seq);
            if (!pending) {
                logger.debug('Received orphan DAP response', { requestSeq: response.request_seq, command: response.command });
                this.emit('orphanResponse', response);
                return;
            }
            if (pending.command !== response.command) {
                throw new DapError(`DAP response command mismatch: request '${pending.command}', response '${response.command}'.`);
            }
            if (pending.generation !== this.transportGeneration) {
                pending.cleanup();
                this.pending.delete(response.request_seq);
                logger.debug('Ignoring late DAP response from a retired transport generation', {
                    requestSeq: response.request_seq,
                    command: response.command,
                    requestGeneration: pending.generation,
                    activeGeneration: this.transportGeneration,
                });
                this.emit('orphanResponse', response);
                return;
            }
            pending.cleanup();
            this.pending.delete(response.request_seq);
            if (response.success) {
                pending.resolve(response);
            }
            else {
                pending.reject(new DapRequestError(pending.command, response.message ?? 'Unknown adapter error', response.body));
            }
            return;
        }
        if (message.type === 'event') {
            if (typeof message.event !== 'string' || !message.event)
                throw new DapError('Invalid DAP event envelope.');
            const event = message;
            const record = {
                seq: this.nextEventSeq++,
                receivedAt: new Date().toISOString(),
                event: event.event,
                ...(event.body === undefined ? {} : { body: event.body }),
            };
            this.eventHistory.push(record);
            if (this.eventHistory.length > MAX_EVENT_HISTORY) {
                this.eventHistory.splice(0, this.eventHistory.length - MAX_EVENT_HISTORY);
            }
            if (event.event === 'exited' || event.event === 'terminated') {
                const exitCode = (event.body as { exitCode?: unknown } | undefined)?.exitCode;
                this.lastTerminalEvent = {
                    seq: record.seq,
                    event: event.event,
                    ...(typeof exitCode === 'number' ? { exitCode } : {}),
                };
            }
            this.emit('event', event);
            this.emit(`event:${event.event}`, event);
            if (!this.startSettled) {
                this.startupWindow.push(record);
                if (this.startupWindow.length > MAX_EVENT_HISTORY) {
                    this.startupWindow.splice(0, this.startupWindow.length - MAX_EVENT_HISTORY);
                }
            }
            return;
        }
        if (message.type === 'request') {
            if (!Number.isSafeInteger(message.seq) || message.seq < 1
                || typeof message.command !== 'string' || !message.command)
                throw new DapError('Invalid DAP reverse request envelope.');
            const request = message;
            this.reverseRequestHistory.push({
                receivedAt: new Date().toISOString(),
                command: request.command,
                ...(request.arguments === undefined ? {} : { arguments: request.arguments }),
            });
            if (this.reverseRequestHistory.length > 50) {
                this.reverseRequestHistory.splice(0, this.reverseRequestHistory.length - 50);
            }
            // A broken reverse request must not retire the whole transport: a
            // throwing listener or a failing response write is logged, and the
            // connection keeps serving the remaining adapter messages.
            try {
                this.emit('reverseRequest', request);
            }
            catch (error) {
                logger.warn('DAP reverse request listener failed', { command: request.command, error });
            }
            try {
                this.sendUnsupportedReverseRequest(request);
            }
            catch (error) {
                logger.warn('Failed to send the unsupported reverse request response', { command: request.command, error });
            }
        }
    }
    sendUnsupportedReverseRequest(request: DebugProtocol.Request): void {
        const response = {
            seq: this.nextSeq++,
            type: 'response',
            request_seq: request.seq,
            command: request.command,
            success: false,
            message: `Reverse request '${request.command}' is not supported by qwen-dap-mcp`,
        };
        this.writeMessage(response);
    }
    captureStderr(chunk: string): void {
        const lines = chunk.split(/\r?\n/).filter(Boolean).slice(-100)
            .map((line) => line.length > MAX_STDERR_LINE_CHARS
                ? line.slice(0, MAX_STDERR_LINE_CHARS) + '… [truncated]' : line);
        this.stderrLines.push(...lines);
        if (this.stderrLines.length > 100) {
            this.stderrLines.splice(0, this.stderrLines.length - 100);
        }
        logger.debug('DAP adapter wrote to stderr', { lineCount: lines.length });
        this.emit('adapterStderr', chunk);
    }
    failProtocol(error: Error): void {
        this.buffer = Buffer.alloc(0);
        this.transportGeneration += 1;
        logger.warn('Fatal DAP protocol error; retiring adapter transport', { error });
        this.rejectAll(error);
        this.emit('protocolError', error);
        this.emit('adapterError', error);
        if (typeof this.child?.kill === 'function') {
            void this.stop().catch((stopError) => {
                logger.warn('Failed while retiring DAP adapter after protocol error', { error: stopError });
            });
        }
        else {
            this.child = undefined;
        }
    }
    rejectAll(error: Error): void {
        for (const pending of this.pending.values()) {
            pending.cleanup();
            pending.reject(error);
        }
        this.pending.clear();
    }
}