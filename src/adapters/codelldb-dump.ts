import { DapError } from '../dap/errors.js';
import { resolveExistingFile } from '../local-path.js';
export type CodeLldbDumpOptions = { dumpPath: string; program?: string; sourceMap?: Record<string, string> };
function assertSafeLldbCommandPath(path: string) {
    // These paths become part of one LLDB command string. Reject command-line
    // control characters before even touching the filesystem so malformed input
    // fails deterministically on every supported OS.
    if (/[\0\r\n]/.test(path)) {
        throw new DapError('LLDB target paths must not contain NUL, carriage-return, or newline characters');
    }
}
function quoteLldbPath(path: string) {
    assertSafeLldbCommandPath(path);
    // One pass escapes every character that is special inside an LLDB
    // double-quoted string: backslash (escape introducer), quote (string
    // terminator) and dollar (LLDB treats `$name` as variable substitution,
    // so an unescaped `$` could expand to something else, for example `$cwd`).
    // A single pass keeps already escaped characters from being escaped twice.
    return `"${path.replace(/[\\"]|\$/g, (match) => '\\' + match)}"`;
}
export function buildCodeLldbDumpConfiguration(options: CodeLldbDumpOptions) {
    assertSafeLldbCommandPath(options.dumpPath);
    if (options.program)
        assertSafeLldbCommandPath(options.program);
    const dumpPath = resolveExistingFile(options.dumpPath, 'Crash dump');
    const program = options.program
        ? resolveExistingFile(options.program, 'Program image')
        : undefined;
    // CodeLLDB's documented postmortem flow is an attach request where LLDB
    // creates a target from the core/minidump and no live process is attached.
    const targetCreateCommand = program
        ? `target create -c ${quoteLldbPath(dumpPath)} ${quoteLldbPath(program)}`
        : `target create -c ${quoteLldbPath(dumpPath)}`;
    return {
        type: 'lldb',
        request: 'attach',
        name: 'qwen-dap-mcp CodeLLDB crash dump',
        targetCreateCommands: [targetCreateCommand],
        processCreateCommands: [],
        ...(options.sourceMap ? { sourceMap: options.sourceMap } : {}),
    };
}