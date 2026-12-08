# Adapter Capabilities and Fallbacks

Every DAP adapter answers `initialize` with its own capability set. The bridge
reads those values at runtime (`debug_start` returns them, and
`session.snapshot().capabilities` exposes them) — the `Initialize` response is
the authoritative source, never this document. This page documents how the
bridge reacts to each capability and what each supported adapter is known for,
so agents can tell a reported unsupported capability apart from a false success.

## Bridge behavior per capability

Source: `src/dap/session.ts` (`assertCapability`, `beginDebugRequest`,
`runtimeSnapshot`). "Gate error" means an immediate, actionable `DapError`
naming the capability and the request — no retry loop, no silent degradation.

| Capability | Affected requests | Behavior when not advertised |
|---|---|---|
| `supportsConfigurationDoneRequest` | `configurationDone` | Skipped in the launch/attach sequence (both GDB and LLVM ordering) |
| `supportsFunctionBreakpoints` | `setFunctionBreakpoints` | Gate error |
| `supportsInstructionBreakpoints` | `setInstructionBreakpoints` | Gate error |
| `supportsDataBreakpoints` | `dataBreakpointInfo`, `setDataBreakpoints` | Gate error |
| `supportsStepBack` | `stepBack`, `reverseContinue` | Gate error |
| `supportsModulesRequest` | `modules` | Gate error; runtime snapshots omit `modules` |
| `supportsDisassembleRequest` | `disassemble` | Gate error; runtime snapshots omit `disassembly` |
| `supportsReadMemoryRequest` | `readMemory` | Gate error |
| `supportsExceptionInfoRequest` | `exceptionInfo` | Gate error; snapshots collect exception info only on exception stops |

Unit tests anchor this matrix against deterministic fake fixtures
(`fixtures/fake-dap-adapter*.mjs`); the negative cases, the positive readMemory
control, the missing-`configurationDone` launch, and the snapshot fallbacks all
live in `test/adapter-capabilities-regression.test.mjs`. Real adapters stay
separate: native end-to-end runs live in `integration/` and the CI workflows.

## GNU GDB DAP (GDB 14+)

- Request ordering: `initialize -> breakpoints -> configurationDone ->
  launch/attach` on GDB 15; newer GDB versions defer `launch/attach` until
  `configurationDone` and reject the early request. The bridge detects only
  that explicit protocol error and retries in deferred mode — other failures
  surface unchanged (`src/dap/session.ts`, GDB branch).
- Frozen core inspection (`debug_open_dump` with `adapter: "gdb"`) requires
  **GDB 18.1+**, which introduced the DAP `coreFile` attach parameter; older
  versions return an explicit unsupported-version error before spawning.
- Remote attach uses an authorized `gdbserver` endpoint (loopback-first
  allowlist). See `docs/gdb-dap.md` and `docs/remote-debugging.md`.
- CI: `native-debug.yml` verifies a compiled C++ fixture (launch, breakpoint,
  stack, locals, crash, teardown) against real GDB on Ubuntu.

## LLVM `lldb-dap`

- Local launch/attach plus core-file inspection: supply both the dump and the
  matching executable to `debug_open_dump` with `adapter: "lldb-dap"`.
- Remote attach behavior varies by LLVM version; prefer the documented
  validated host/port builder and an SSH/VPN tunnel. See `docs/lldb-dap.md`.
- CI: the Linux native fixture verifies launch, stop, stack, locals, crash and
  teardown against `lldb-dap-18` on Ubuntu 24.04.

## CodeLLDB (`vadimcn.vscode-lldb` 1.11.0+)

- Local native launch/attach and the Windows minidump workflow
  (`debug_open_dump` with `adapter: "codelldb"`). Core/minidump inspection
  runs through the normal DAP attach surface; the session records the
  postmortem distinction and rejects live-only operations.
- Windows symbols: build with MSVC `/Zi /Od /DEBUG` and keep the matching PDB
  next to the executable. See `docs/CODELLDB_WINDOWS.md`.
- CI: the Windows GitHub Action compiles a dedicated fixture and verifies
  breakpoints, locals, crash stops and cleanup against the real adapter.

## `rr` record/replay (Linux)

- `rr` records a run and `rr-replay` replays it under a debugger; the replay
  readiness honors the configured `readyTimeoutMs` instead of a fixed ceiling,
  and `stop()` resolves only after the owned process actually exited.
- Replay-only features (for example reverse execution) depend on the replay
  adapter advertising `supportsStepBack`; the gate error applies as above.
- CI: the `native-linux-rr` job in `native-debug.yml` records and replays the
  compiled fixture under real `rr` on Ubuntu 24.04 (`integration/rr-native.mjs`);
  hosts without `rr` skip with the documented discovery reason, and the
  record/replay plumbing itself is anchored by unit tests against an owned
  fake `rr` executable (`test/rr-subprocess-regression.test.mjs`).

## Reading the runtime truth

`debug_start` (and every session tool result) carries the capability set the
active adapter actually advertised. When a tool reports a gate error, the fix
is either a different adapter or an accepted limitation — never a retry loop.