# Qwen DAP MCP documentation

This fork now uses **src/**/*.ts as the authoritative runtime sources** (52 modules). The generated src/**/*.js mirrors preserve existing Node ESM imports, while dist/ contains the compiled runtime and generated declarations. The recovered v0.12.0 source snapshot provides original TypeScript references for 21 modules; the later v0.18.2 npm release did not contain its original .ts files. See [migration status](typescript-migration.md) for the completed strict TypeScript migration.

## Development

Requires Node.js 20 or later.

    npm ci
    npm run build
    npm test
    npm run check

The build compiles src/**/*.ts with tsc to dist/**/*.js and dist/**/*.d.ts, then mirrors the JavaScript into src/ for compatibility. To test the stdio entrypoint without a debugger:

    node dist/index.js --help

To install this fork in Qwen Code:

    qwen extensions install spk-c/Qwen-dap-mcp

Native debugger integration tests should only run against owned/authorized targets in a controlled environment. Unit and smoke tests do not launch applications or attach to processes.

## Security

QWEN_DAP_MCP_PROFILE=inspect selects inspect-only DAP transport policy. A permitted core/minidump attach must match a strict, known postmortem configuration. Live attach, launch, evaluate and execution-control commands are denied.

Running any external debugger binary is still privileged: use trusted adapters and HOL Guard if you require explicit action approvals. Do not enable QWEN_DAP_MCP_TOOLSET=full for untrusted agents.

Remote debugging is loopback-only by default, with QWEN_DAP_MCP_REMOTE_DEBUG_HOSTS for explicitly trusted remote hosts.

Evidence bundle export/import validates file identity: the final path component must be a regular file (symlinks, junctions and reparse points are rejected via `lstat`), output is capped at 8 MiB, JSON nesting at 128 levels, and imported bundles at 100 hypotheses. On POSIX, `O_NOFOLLOW` plus an `fstat` ino/dev comparison closes the check-and-open race. Windows has no `O_NOFOLLOW`, so the `fstat` identity comparison is the remaining mitigation: a symlink swapped in after validation that points at a different file is still rejected, while one pointing at the same file is harmless.

The maintained fork is configured to publish the `@slp-dev1/qwen-dap-mcp` npm package using OIDC Trusted Publishing. Only published npm versions include released fork changes; unreleased changes remain on GitHub. See [publishing](publishing.md).

## Guided setup and debugging

- [Reproducible native C++ crash → real GDB evidence → temporary fix → verification](demo-native-crash.md)
- [Official discovery links and accurate third-party directory listing](discoverability.md)
- [Illustrated, non-simulated-workflow graphic](media/native-debugging-workflow.svg)


- [Debug a native C/C++ crash with Qwen Code](tutorial-cpp-crash-debugging.md)
- [Analyze a Windows minidump with CodeLLDB](tutorial-windows-minidump.md)
- [Set up GDB/LLDB DAP debugging for MCP](tutorial-gdb-lldb-mcp.md)

These examples describe intended debugger workflows for trusted, owned test programs. Refer to the platform-specific setup guides for exact adapter support and limitations.

## Claude Code, Codex and other MCP clients

The native debugger bridge is compatible with local **stdio MCP** clients and is not tied to the Qwen model. The model may run in a cloud provider, but the MCP process and native debugger must run in an environment with access to the target binary.

- [Claude Code installation and native crash debugging](clients/claude-code.md)
- [OpenAI Codex CLI and IDE integration](clients/codex.md)
- [Gemini CLI, Cursor, VS Code Copilot, other clients and compatibility matrix](clients/other-clients.md)
- [Client-specific example configurations](https://github.com/spk-c/Qwen-dap-mcp/tree/main/examples/clients)

Run `npm run test:clients` to validate sample configurations and perform real stdio MCP initialize/tool-discovery smoke tests with multiple client identities (not proprietary client binaries). For native debugger coverage, review dedicated adapter E2E workflows.

## Real CLI configuration checks

The Real CLI MCP registration GitHub Actions workflow installs pinned official Claude Code and Codex executables and verifies that each can register and list the local MCP server in isolated temporary configuration directories without user credentials. The existing cross-client initialize/tools-list tests verify the live stdio protocol, and native debugger E2E tests check GDB/LLDB execution. This does not prove a model-driven tool call in an authenticated Claude/Codex session. A separately approved, manual-only and paid [model-driven MCP E2E workflow](authenticated-model-e2e.md) now provides that test path; it is not executed as part of normal CI.

## Runtime coverage regression suite (Issue #68, November 2026)

The test suite now includes deterministic cross-platform fixtures for GDB/LLDB/CodeLLDB configuration and discovery, source/disassembly correlation, crash and hang analysis, ASLR-resistant runtime comparisons, ABI argument mapping, evidence-scored failure hypotheses, stack-integrity checks, and explicit-only lock-owner cycle detection. The fixtures never start arbitrary binaries or attach to external processes; native debugger end-to-end tests remain separate in CI.

Use npm run test:coverage for Node's built-in coverage measurement. Current CI minimums are **70% lines, 76% functions and 80% branches** on the covered test run. These are deliberately below the observed local Windows values (86.80% lines / 83.43% branches / 88.36% functions) to leave cross-platform margin; a successful CI run is still required before a coverage claim for Linux. Keep raising the minimums only when genuine runtime paths are exercised, not by adding empty smoke tests or blanket exclusions. The 80%+ lines development target is tracked in Issue #68 and the v0.20.0 roadmap.

## Coverage and concurrency hardening (November 2026, Issue #68)

A new set of regression suites exercises the intelligent diagnosis operand parser (Intel x86, AT&T and ARM memory operands), the autonomous agent's evidence/fix/verification state machine, 32 parallel logical requests and cancellation, symbol identity/discovery, live watchpoint timeline cleanup using a fully mocked DAP connection, and HOL Guard's fail-closed policies and privacy handling. These tests use owned temporary fixtures and in-memory event simulation; they do not attach to arbitrary processes or start user targets.

Two real runtime defects were corrected: the Intel scaled-index detector previously used an instruction-relative offset for matches within a memory operand, so expressions like [rbx + rcx*4] could lose the index role; and a thenable with a throwing then getter could permanently leak a session's active-request count. Timeout parsing for HOL Guard also now rejects trailing non-numeric text. The canonical edits are in the TypeScript sources; generated JS mirrors and dist artifacts remain part of the package and must be rebuilt together.

On the local Windows test runner, npm run test:coverage passes 192 tests and reports **70.01% line, 77.40% function, and 81.71% branch coverage**. The required CI floors at that time were **68% line, 74% function, and 79% branch** to provide cross-platform headroom; verify the actual Linux coverage output on the PR before merging. Authenticated, model-driven Claude/Codex E2E calls still require an explicit opt-in and are not claimed by the existing real-CLI registration test. See Issue #68 for the next work items. These figures are historical; the current floors and measurements are listed in the v0.20.0 coverage status below.

## v0.20.0 coverage status (December 2026)

The v0.20.0 roadmap work raised the CI coverage floors from 68/74/79 to **70% lines, 76% functions and 80% branches** and replaced smoke-level session coverage with real runtime paths. On the local Windows test runner (Node v26.12.1), `npm run check` passes **449 tests (438 pass, 0 fail, 11 platform/CI skips)** and `npm run test:coverage` reports **86.79% lines, 83.38% branches and 88.36% functions** across all files.

New deterministic suites cover the real `DapSession` runtime paths (mutation stop waits, GDB launch ordering and deferred configurationDone, the GDB variables paging retry, runtime snapshot collection with locals dedupe/registers/disassembly/modules/exception info/collection errors, thread-stop edge cases and disconnect tolerance) and the complete `debug_adopt_child` handler (fail-closed gates, launch and attach adoption, child initialize failure cleanup and adapter discovery failures), all through a behavior-flag-driven fake DAP adapter that never launches a target. The re-audit follow-up (N-1…N-5) added further regression suites: `rr` replay spawn-error recovery (cross-platform zombie guard plus a Linux end-to-end check), strict base64 memory decoding edge cases, the sticky terminal-event tracker past the 200-event history cap, and aggregate-deadline clamping for the timeline and progress-probe sampling loops; a final-review follow-up anchors the relative-adapter-path resolution against the spawn cwd, and a CodeQL follow-up makes the CodeLLDB dump path quoting escape backslash, quote and dollar in one pass so Windows-style paths reach the LLDB command as escaped `\\` pairs. The Linux `rr` end-to-end job builds rr 5.10.0 from source — Ubuntu noble only ships rr 5.7.0, whose static CPUID table predates Granite Rapids (`0xa06d0`) — and probes one real record so hosts whose CPU microarchitecture rr does not recognize skip the record/replay tests with the concrete rr output.

JavaScript adapter files (`.mjs`, `.cjs`, `.js`) passed as the adapter command are now spawned through the current Node runtime instead of directly: Windows raises EFTYPE for such files and POSIX does not guarantee the executable bit. Native EFTYPE/EACCES diagnostics for genuinely invalid executables are unchanged. A short confirm window after the `spawn` event now rejects starts whose child exits immediately — a silent glibc `posix_spawn` exec failure surfaces as exit 127 one tick later — and events emitted during that window are replayed to `waitForEvent` callers that register after `start()` resolves.

## Real-adapter fault injection (Issue #68)

The [controlled subprocess stress tests](../test/adapter-failure-stress.test.mjs) exercise 96 overlapping requests across four independent DAP adapters, process crash and restart, timeout and recovery, degraded responses and malformed frames. These tests run without real debuggees, API credentials, or provider inference. A dedicated [manual authenticated E2E guide](authenticated-model-e2e.md) documents the separate paid AI-client test.
