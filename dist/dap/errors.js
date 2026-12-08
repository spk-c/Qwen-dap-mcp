export class DapError extends Error {
    constructor(message, options) {
        super(message, options);
        this.name = 'DapError';
    }
}
export class DapRequestError extends DapError {
    command;
    responseBody;
    constructor(command, message, responseBody) {
        super(`DAP request '${command}' failed: ${message}`);
        this.name = 'DapRequestError';
        this.command = command;
        this.responseBody = responseBody;
    }
}
export class DapTimeoutError extends DapError {
    constructor(operation, timeoutMs) {
        super(`Timed out waiting for ${operation} after ${timeoutMs} ms`);
        this.name = 'DapTimeoutError';
    }
}
/**
 * Actionable hint for a failed adapter spawn. Windows reports a non-PE or
 * wrong-architecture binary as EFTYPE, POSIX reports ENOEXEC; both mean the
 * file is not a runnable executable for this platform. Node 20's older
 * libuv on Windows reports ERROR_BAD_EXE_FORMAT as the bare code UNKNOWN,
 * which is normalized to the same format hint.
 */
export function spawnFailureHint(error) {
    const code = error?.code;
    switch (code) {
        case 'ENOENT':
            return 'The adapter command was not found; verify adapterPath or install the debugger.';
        case 'EACCES':
        case 'EPERM':
            return 'The adapter file is not executable or permission was denied; check file permissions.';
        case 'ENOEXEC':
        case 'EFTYPE':
        case 'UNKNOWN':
            return 'The adapter is not a valid executable for this platform; check the architecture (e.g. x64 vs ARM64).';
        default:
            return undefined;
    }
}