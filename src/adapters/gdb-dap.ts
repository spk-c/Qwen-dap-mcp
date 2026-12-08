import { statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DapError } from '../dap/errors.js';
import { resolveExistingDirectory, resolveExistingFile } from '../local-path.js';
import { buildRemoteTcpEndpoint, parseRemoteTcpTarget, } from '../remote-endpoint.js';
export interface GdbDapLaunchOptions {
    program: string;
    cwd?: string;
    args?: string[];
    env?: NodeJS.ProcessEnv;
    stopOnEntry?: boolean;
    stopAtBeginningOfMainSubprogram?: boolean;
}
export interface GdbDapPidAttachOptions { pid: number; program?: string }
export interface GdbDapRemoteOptions {
    target?: string;
    host?: string;
    port?: number;
    program?: string;
    policyEnv?: NodeJS.ProcessEnv;
}
export interface GdbDapCoreOptions { coreFile: string; program?: string }
export const MIN_GDB_DAP_MAJOR = 14;
function isFile(path: string): boolean {
    try {
        return statSync(path).isFile();
    }
    catch {
        return false;
    }
}
function executableNames(): string[] {
    if (process.platform === 'win32')
        return ['gdb.exe'];
    return ['gdb', 'gdb-19', 'gdb-18', 'gdb-17', 'gdb-16', 'gdb-15', 'gdb-14'];
}
function findOnPath(command: string): string | undefined {
    const locator = process.platform === 'win32' ? 'where.exe' : 'which';
    const result = spawnSync(locator, [command], {
        encoding: 'utf8',
        windowsHide: true,
        shell: false,
        timeout: 5_000,
        maxBuffer: 64 * 1024,
    });
    if (result.error || result.status !== 0 || !result.stdout)
        return undefined;
    const first = result.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
    return first && isFile(first) ? first : undefined;
}
export function parseGdbVersion(output: string) {
    const firstLine = output.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? '';
    // `minor` is always the first dot segment of the version (14.1.0 -> minor 1);
    // patch/build segments are intentionally ignored. The optional `\)?` lets the
    // canonical banner match after a package-name prefix such as
    // "gdb-14.1-3.fc40 (GNU gdb) 13.2", where the banner version (13.2) — not the
    // package prefix (14.1) — is the real GDB version.
    const match = firstLine.match(/\b(?:GNU\s+)?gdb\)?(?:\s+\([^)]*\))?\s+(\d+)(?:\.(\d+))?/i)
        ?? output.match(/\bgdb[^\d]*(\d+)(?:\.(\d+))?/i);
    if (!match)
        return undefined;
    return {
        major: Number(match[1]),
        ...(match[2] === undefined ? {} : { minor: Number(match[2]) }),
        raw: firstLine || match[0],
    };
}
export function assertGdbDapVersionSupported(version: { major: number; minor?: number }): void {
    if (version.major < MIN_GDB_DAP_MAJOR) {
        throw new DapError(`GDB ${version.major}${version.minor === undefined ? '' : `.${version.minor}`} is too old for the built-in DAP interpreter. GDB ${MIN_GDB_DAP_MAJOR}+ is required.`);
    }
}
function probeGdbVersion(command: string) {
    const result = spawnSync(command, ['--version'], {
        encoding: 'utf8',
        windowsHide: true,
        shell: false,
        timeout: 8_000,
        maxBuffer: 128 * 1024,
    });
    if (result.error || result.status !== 0) {
        throw new DapError(`Unable to execute GDB at ${command}: ${result.error?.message ?? result.stderr?.trim() ?? `exit ${String(result.status)}`}`);
    }
    const version = parseGdbVersion(`${result.stdout ?? ''}\n${result.stderr ?? ''}`);
    if (!version)
        throw new DapError(`Unable to parse GDB version from ${command}.`);
    assertGdbDapVersionSupported(version);
    return version;
}
function resultFor(command: string, source: string, searched: string[]) {
    return {
        command,
        args: ['--interpreter=dap', '--quiet', '--nx'],
        source,
        searched,
        version: probeGdbVersion(command),
    };
}
export type GdbDapDiscoveryOptions = { env?: NodeJS.ProcessEnv; explicitPath?: string; allowPathFallback?: boolean };
export function discoverGdbDap(options: GdbDapDiscoveryOptions = {}) {
    const env = options.env ?? process.env;
    const searched: string[] = [];
    if (options.explicitPath) {
        const candidate = resolveExistingFile(options.explicitPath, 'GDB executable');
        searched.push(candidate);
        return resultFor(candidate, 'explicit', searched);
    }
    for (const key of ['GDB_DAP_PATH', 'GDB_PATH']) {
        const raw = env[key];
        if (!raw)
            continue;
        const candidate = resolve(raw);
        searched.push(candidate);
        if (isFile(candidate))
            return resultFor(candidate, 'environment', searched);
    }
    if (env.GDB_HOME) {
        const candidate = join(resolve(env.GDB_HOME), 'bin', process.platform === 'win32' ? 'gdb.exe' : 'gdb');
        searched.push(candidate);
        if (isFile(candidate))
            return resultFor(candidate, 'home', searched);
    }
    if (options.allowPathFallback !== false) {
        for (const name of executableNames()) {
            searched.push(name);
            const candidate = findOnPath(name);
            if (candidate)
                return resultFor(candidate, 'path', searched);
        }
    }
    throw new DapError(`GDB with DAP support was not found. Install GDB ${MIN_GDB_DAP_MAJOR}+, set GDB_PATH/GDB_DAP_PATH/GDB_HOME, or pass adapterPath. Searched: ${searched.join(', ')}`);
}
export function buildGdbDapLaunchConfiguration(options: GdbDapLaunchOptions) {
    const program = resolveExistingFile(options.program, 'Program executable');
    const cwd = options.cwd
        ? resolveExistingDirectory(options.cwd, 'Working directory')
        : dirname(program);
    return {
        program,
        args: options.args ?? [],
        cwd,
        ...(options.env ? { env: options.env } : {}),
        stopOnEntry: options.stopOnEntry ?? false,
        ...(options.stopAtBeginningOfMainSubprogram === undefined
            ? {}
            : { stopAtBeginningOfMainSubprogram: options.stopAtBeginningOfMainSubprogram }),
    };
}
export function buildGdbDapPidAttachConfiguration(options: GdbDapPidAttachOptions) {
    if (!Number.isSafeInteger(options.pid) || options.pid <= 0) {
        throw new DapError(`GDB attach PID must be a positive safe integer; received ${String(options.pid)}`);
    }
    return {
        pid: options.pid,
        ...(options.program ? { program: resolveExistingFile(options.program, 'Program image') } : {}),
    };
}
export function resolveGdbDapRemoteEndpoint(options: GdbDapRemoteOptions) {
    const hasTarget = typeof options.target === 'string' && options.target.trim().length > 0;
    const hasHost = typeof options.host === 'string' && options.host.trim().length > 0;
    const hasPort = options.port !== undefined;
    if (hasTarget && (hasHost || hasPort)) {
        throw new DapError('Specify either target or host+port for GDB remote attach, not both forms.');
    }
    if (hasTarget)
        return parseRemoteTcpTarget(options.target as string, options.policyEnv);
    if (!hasHost || !hasPort) {
        throw new DapError('GDB remote attach requires host and port (or the backward-compatible TCP target form).');
    }
    return buildRemoteTcpEndpoint(options.host as string, options.port as number, options.policyEnv);
}
export function buildGdbDapRemoteAttachConfiguration(options: GdbDapRemoteOptions) {
    const endpoint = resolveGdbDapRemoteEndpoint(options);
    return {
        target: endpoint.target,
        ...(options.program ? { program: resolveExistingFile(options.program, 'Program image') } : {}),
    };
}
export function buildGdbDapCoreConfiguration(options: GdbDapCoreOptions) {
    return {
        coreFile: resolveExistingFile(options.coreFile, 'Crash dump'),
        ...(options.program ? { program: resolveExistingFile(options.program, 'Program image') } : {}),
    };
}