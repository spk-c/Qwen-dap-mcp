import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { DapError, spawnFailureHint } from '../dap/errors.js';
import { buildRrReplayPlan } from './rr.js';
const MAX_STDERR_LINES = 100;
const SIGTERM_GRACE_MS = 1_500;
const SIGKILL_GRACE_MS = 2_000;
function hasExited(child) {
    return child.exitCode !== null || child.signalCode !== null;
}
function waitForExit(child, timeoutMs) {
    if (hasExited(child))
        return Promise.resolve(true);
    return new Promise((resolve) => {
        let settled = false;
        const finish = (exited) => {
            if (settled)
                return;
            settled = true;
            clearTimeout(timer);
            child.off('exit', onExit);
            resolve(exited);
        };
        const onExit = () => finish(true);
        const timer = setTimeout(() => finish(hasExited(child)), timeoutMs);
        child.once('exit', onExit);
    });
}
export class ManagedRrReplay {
    child;
    stderrLines = [];
    traceDir;
    port;
    rr;
    startedAt;
    readyConfirmed = false;
    status() {
        const child = this.child;
        return {
            running: Boolean(child && !hasExited(child)),
            readyConfirmed: this.readyConfirmed,
            ...(child?.pid ? { pid: child.pid } : {}),
            ...(this.traceDir ? { traceDir: this.traceDir } : {}),
            ...(this.port ? { port: this.port } : {}),
            ...(this.rr ? { rr: this.rr } : {}),
            stderrTail: [...this.stderrLines],
            ...(this.startedAt ? { startedAt: this.startedAt } : {}),
        };
    }
    async start(options) {
        if (this.child && !hasExited(this.child)) {
            throw new DapError('An rr replay process is already running for this debugger session.');
        }
        const plan = buildRrReplayPlan({
            traceDir: options.traceDir,
            port: options.port,
            ...(options.rrPath ? { rrPath: options.rrPath } : {}),
        });
        this.stderrLines = [];
        this.readyConfirmed = false;
        this.traceDir = plan.traceDir;
        this.port = options.port;
        this.rr = plan.rr;
        this.startedAt = new Date().toISOString();
        let child;
        try {
            child = spawn(plan.command, plan.args, {
                cwd: plan.traceDir,
                env: process.env,
                stdio: ['pipe', 'pipe', 'pipe'],
                shell: false,
                windowsHide: true,
            });
        }
        catch (error) {
            const hint = spawnFailureHint(error);
            throw new DapError(`Failed to start rr replay: ${error.message}${hint ? `. ${hint}` : ''}`, { cause: error });
        }
        this.child = child;
        const capture = (chunk) => {
            const lines = String(chunk).split(/\r?\n/).filter(Boolean);
            this.stderrLines.push(...lines);
            if (this.stderrLines.length > MAX_STDERR_LINES) {
                this.stderrLines.splice(0, this.stderrLines.length - MAX_STDERR_LINES);
            }
        };
        child.stdout.on('data', capture);
        child.stderr.on('data', capture);
        await new Promise((resolve, reject) => {
            const onSpawn = () => {
                cleanup();
                resolve();
            };
            const onError = (error) => {
                cleanup();
                // A spawn error emits no exit event, so the child would otherwise
                // stay a zombie (exitCode/signalCode null) that blocks the next
                // start() with "already running" even though no process exists.
                if (this.child === child) {
                    this.child = undefined;
                }
                const hint = spawnFailureHint(error);
                reject(new DapError(`Failed to start rr replay: ${error.message}${hint ? `. ${hint}` : ''}`, { cause: error }));
            };
            const cleanup = () => {
                child.off('spawn', onSpawn);
                child.off('error', onError);
            };
            child.once('spawn', onSpawn);
            child.once('error', onError);
        });
        const readyTimeoutMs = Math.min(Math.max(options.readyTimeoutMs ?? 3_000, 250), 15_000);
        const started = Date.now();
        while (Date.now() - started < readyTimeoutMs) {
            if (hasExited(child)) {
                const detail = child.signalCode ? `signal ${child.signalCode}` : `exit code ${String(child.exitCode)}`;
                throw new DapError(`rr replay exited before debugger attach (${detail}). stderr: ${this.stderrLines.slice(-10).join(' | ')}`);
            }
            if (this.stderrLines.some((line) => /listen|gdb|remote|waiting/i.test(line))) {
                this.readyConfirmed = true;
                break;
            }
            // The readiness wait is bounded solely by readyTimeoutMs; when the
            // pattern never arrives, status() reports readyConfirmed=false so a
            // silent adapter is not claimed ready before it can actually listen.
            await delay(100);
        }
        // A pattern that arrived during the final poll interval still counts as
        // observed: the configured timeout bounds the wait, not the polling
        // granularity (otherwise a pattern at timeout-epsilon is dropped).
        if (!this.readyConfirmed && this.stderrLines.some((line) => /listen|gdb|remote|waiting/i.test(line))) {
            this.readyConfirmed = true;
        }
        return this.status();
    }
    async stop() {
        const child = this.child;
        if (!child)
            return this.status();
        if (!hasExited(child)) {
            child.kill('SIGTERM');
            // Bound the wait by the actual exit event so stop() never resolves
            // while the owned replay process is still alive.
            const exitedAfterTerm = await waitForExit(child, SIGTERM_GRACE_MS);
            if (!exitedAfterTerm) {
                child.kill('SIGKILL');
                await waitForExit(child, SIGKILL_GRACE_MS);
            }
        }
        this.child = undefined;
        return this.status();
    }
}