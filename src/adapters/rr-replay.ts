import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { DapError } from '../dap/errors.js';
import { buildRrReplayPlan } from './rr.js';
const MAX_STDERR_LINES = 100;
export interface ManagedRrReplayOptions {
    traceDir: string;
    port: number;
    rrPath?: string;
    readyTimeoutMs?: number;
}
function hasExited(child: ChildProcessWithoutNullStreams): boolean {
    return child.exitCode !== null || child.signalCode !== null;
}
export class ManagedRrReplay {
    child?: ChildProcessWithoutNullStreams;
    stderrLines: string[] = [];
    traceDir?: string;
    port?: number;
    rr?: ReturnType<typeof buildRrReplayPlan>['rr'];
    startedAt?: string;
    status() {
        const child = this.child;
        return {
            running: Boolean(child && !hasExited(child)),
            ...(child?.pid ? { pid: child.pid } : {}),
            ...(this.traceDir ? { traceDir: this.traceDir } : {}),
            ...(this.port ? { port: this.port } : {}),
            ...(this.rr ? { rr: this.rr } : {}),
            stderrTail: [...this.stderrLines],
            ...(this.startedAt ? { startedAt: this.startedAt } : {}),
        };
    }
    async start(options: ManagedRrReplayOptions) {
        if (this.child && !hasExited(this.child)) {
            throw new DapError('An rr replay process is already running for this debugger session.');
        }
        const plan = buildRrReplayPlan({
            traceDir: options.traceDir,
            port: options.port,
            ...(options.rrPath ? { rrPath: options.rrPath } : {}),
        });
        this.stderrLines = [];
        this.traceDir = plan.traceDir;
        this.port = options.port;
        this.rr = plan.rr;
        this.startedAt = new Date().toISOString();
        const child = spawn(plan.command, plan.args, {
            cwd: plan.traceDir,
            env: process.env,
            stdio: ['pipe', 'pipe', 'pipe'],
            shell: false,
            windowsHide: true,
        });
        this.child = child;
        const capture = (chunk: string | Buffer) => {
            const lines = String(chunk).split(/\r?\n/).filter(Boolean);
            this.stderrLines.push(...lines);
            if (this.stderrLines.length > MAX_STDERR_LINES) {
                this.stderrLines.splice(0, this.stderrLines.length - MAX_STDERR_LINES);
            }
        };
        child.stdout.on('data', capture);
        child.stderr.on('data', capture);
        await new Promise<void>((resolve, reject) => {
            const onSpawn = () => {
                cleanup();
                resolve();
            };
            const onError = (error: Error) => {
                cleanup();
                reject(new DapError(`Failed to start rr replay: ${error.message}`, { cause: error }));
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
            if (this.stderrLines.some((line) => /listen|gdb|remote|waiting/i.test(line)))
                break;
            // The readiness wait is bounded solely by readyTimeoutMs so a slow
            // adapter is not reported ready before it can actually listen.
            await delay(100);
        }
        return this.status();
    }
    async stop() {
        const child = this.child;
        if (!child)
            return this.status();
        if (!hasExited(child)) {
            child.kill('SIGTERM');
            const deadline = Date.now() + 1_500;
            while (!hasExited(child) && Date.now() < deadline)
                await delay(50);
            if (!hasExited(child)) {
                child.kill('SIGKILL');
                await delay(50);
            }
        }
        this.child = undefined;
        return this.status();
    }
}