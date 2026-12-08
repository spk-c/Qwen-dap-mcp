---
name: native-runtime-debug
description: Diagnose native C/C++ crashes, hangs/deadlocks, bad runtime state, and crash dumps with qwen-dap-mcp and DAP. Use for crashes, minidumps/core dumps, processes that stop making progress, lock/wait triage, unexpected variable changes, differential good-versus-bad runtime comparison, bounded value/write tracing, breakpoint-driven investigation, and verifying native fixes with CodeLLDB or another authorized local DAP target.
---

# Native Runtime Debugging

Reason from structured debugger evidence, not from logs or source guessing. Targets are local and owned/authorized, reached through a DAP adapter (CodeLLDB, LLVM lldb-dap, GNU GDB DAP, rr). Never assume a specific debugger is installed — discover the available adapter and capabilities first, and report unsupported capabilities instead of faking them.

## Tool selection (default `agent` toolset — 18 tools)

| Tool | Use when |
|---|---|
| `debug_status` | First call in any session: lifecycle state, selected stop, recent DAP events, bounded adapter stderr. Read-only; changes nothing. |
| `debug_sessions` | Create/list/close named sessions for isolated targets or baseline-vs-candidate runs (`terminateDebuggee` controls teardown). |
| `debug_open_dump` | Open a core/minidump: bounded postmortem evidence; starts only the adapter, never executes the crashed program. |
| `debug_this_crash` | Fatal exception/signal, invalid access, abort: diagnosis, optional autonomous fix cycle, verification. Modes: `current`, `live`, `codelldb`, `lldb-dap`, `gdb`, `dump`. |
| `debug_this_hang` | Stuck, deadlocked, waiting forever, or spinning without progress: bounded observation + all-thread triage. Modes: `current`, `live`, `codelldb`, `lldb-dap`, `gdb`. |
| `debug_compare_runs` | Known-good vs failing run stopped at comparable states: read-only semantic diff with evidence budget. |
| `debug_trace_value` | Bounded temporal write timeline of one variable (`accessType: write\|readWrite`, aggregate deadline). |
| `debug_find_writer` | One immediate writer of a suspicious value is enough. |
| `debug_causal_trace` | Bounded consumer→producer chain from an already identified suspicious value (live target only). |
| `debug_progress_probe` | Distinguish blocking from busy-loop via bounded resume/pause intervals. |
| `debug_runtime_report` | Full normalized crash fingerprint, symbol health, sanitizer correlation, competing hypotheses, breakpoint plan. |
| `debug_adaptive_evidence` | Evidence depth unknown: progressively richer bounded phases instead of one maximal snapshot. |
| `debug_trace_lifetime` | Suspected stale object ownership / use-after-free: lifetime provenance. |
| `debug_diagnose_stop` | Intelligent analysis of the current stop: project-frame selection, operand analysis, ranked hypotheses. |
| `debug_source_disassembly` | Raw `faultCorrelation` plus selected `projectFrame` and its operand context. |
| `debug_run_to_stop` | Run an already initialized generic DAP adapter (`launch`/`attach`) to the next stop. |
| `debug_snapshot` | Bounded snapshot of the current stopped state (stack, locals, optional modules/exception info). |
| `debug_disconnect` | End a session; `terminateDebuggee=false` preserves dump/postmortem targets. |

**`forensics` toolset** additionally exposes: `debug_reverse_execution`, `debug_cluster_crashes`, `debug_regression_oracle`, `debug_child_requests`, `debug_adopt_child`, `debug_time_travel` (rr record/replay), `debug_thread_timeline`, `debug_symbol_doctor`, `debug_dump_batch`, `debug_crash_families`, `debug_cpp_object`, `debug_evidence_bundle`, `debug_adapter_doctor`.

**`full` toolset** additionally exposes manual DAP primitives: per-adapter start/launch/attach helpers (including `debug_codelldb_info`, `debug_start_codelldb`, `debug_launch_codelldb`, `debug_set_exception_breakpoints`), breakpoints (source/function/instruction/data), `debug_pause`/`debug_continue`/`debug_step`/`debug_evaluate`, and read-only `debug_threads`/`debug_stack`/`debug_scopes`/`debug_variables`/`debug_modules`/`debug_disassemble`/`debug_read_memory`/`debug_exception_info`/`debug_events`/`debug_data_breakpoint_info`.

Select with `QWEN_DAP_MCP_TOOLSET` (`agent` default, `forensics`, `full`). Explicit toolset and DAP-policy settings override profile defaults; remote allowlisting and HOL Guard stay independent. Security profiles: `inspect`, `local-debug` (default), `advanced`.

## Decision trees

### Crash

```text
fatal exception / signal / invalid access / abort
→ debug_this_crash(mode="codelldb"|"lldb-dap"|"gdb", program, args, cwd, analysis={projectRoots:[...]})
→ workflow={stage:"autonomous", maxIterations:3}: follow nextActions, honor each action.requires,
  pass agentState back unchanged (never edit serialized state yourself)
→ weak evidence → collect-evidence action instead of a patch
→ after edit/rebuild: stage="verify" with the returned verificationBaseline
→ a changed crash is re-baselined, not auto-reverted
```

### Hang

```text
stuck / deadlock / no progress / spinning
→ debug_this_hang(mode="current" | bounded live launch, observeMs=...)
→ read in order: observation → allThreadTriage → deadlock → pointerProvenance → nextActions
→ deadlock-candidate is heuristic; only lockGraph.cycleProven=true proves a wait-for cycle
→ runnable project thread + no blocking primitive → busy-loop/livelock, not deadlock
```

### Dump

```text
core/minidump file (frozen postmortem)
→ debug_open_dump(dumpPath, program (required for lldb-dap), sourceMap?)
→ debug_snapshot / debug_diagnose_stop / debug_source_disassembly (agent tier)
→ never resume, step, or set watchpoints on a dump
→ finish with debug_disconnect(terminateDebuggee=false)
→ a stale dump cannot verify a source fix; rebuild or regenerate
```

### Compare

```text
known-good vs failing at a comparable logical phase
→ debug_sessions(action="create", sessionId="baseline" / "candidate")
→ drive both to the same phase → debug_compare_runs(baselineSessionId, candidateSessionId, snapshot={...})
→ read in order: firstMeaningfulDifference → locals → exception → stack → registers
  → symbolHealth/modules → evidenceBudget → limitations
→ raw non-null address changes are marked unstable (ASLR); null↔non-null is semantic
→ suspicious value → debug_trace_value in the live candidate session
```

### Writer

```text
unexpected variable write
→ one immediate writer enough? → debug_find_writer
→ write sequence matters? → debug_trace_value(name, accessType="write", maxStops, timeoutMs)
→ need the producer chain? → debug_causal_trace (resumes the live target)
→ frozen dump or unsafe-to-resume target? → stop after the current evidence
```

## Evidence before change

- Capture and classify the stop before editing: classification → faultLocation → projectFrame → frameSelection → operandAnalysis → callChain → hypotheses.
- Honor stop reasons and timeouts: a timeout means "no stop/exit in the bounded window", not proof of zero progress; `stopReason` explains deterministic stops.
- Smallest fix: prefer the earliest source-confirmed producer/ownership boundary over a defensive guard at the crash site.
- Reproduce: only a complete clean terminal reproduction (exit 0) supports `fixed`; a breakpoint, entry stop, pause, step, or configured first-chance exception is not proof.
- `verificationQuality.score` is debugger evidence only — build success, project tests, and exact reproduction inputs stay `external-unverified` until you report them.
- Verification verdicts: `fixed` / `not-fixed` / `changed-failure` / `inconclusive`. Windows source paths are compared canonically.

## Interpretation rules

- Poison values (`0xFEEEFEEE`, `0xDDDDDDDD`, `0xCDCDCDCD`, `0xCCCCCCCC`, `0xDEADBEEF`) strengthen lifetime/uninitialized hypotheses but are not standalone proof; prefer sanitizer allocation/free provenance. An observed writer can propagate an already-invalid pointer.
- Claim "null dereference" only when the faulting instruction actually uses the register as a memory operand (e.g. dereferences `[RAX]` with `RAX = 0x0`).
- Keep `faultLocation`/`faultCorrelation` (literal stopped frame) separate from `projectFrame`/`operandAnalysis` (first likely application frame); check `operandAnalysis.likelyFaultOperand.faultingFrame`.
- High project-frame confidence means "very likely project code", not proven root cause. A confirmed writer is temporal evidence, not automatic root-cause proof — confirm assignment, lifetime, and ownership in source.
- First-chance/configured exception stops are diagnostic, not fatal: continue the reproduction or gather stronger fatal evidence.
- On Windows a requested pause can surface as `DebugBreak`/`0x80000003` — do not classify it as an application crash when it immediately follows the pause.
- Launch/attach/pause/step change target execution state: authorized targets only, policy- and HOL-Guard-gated; read-only thread/stack/scope/variable collection stays on the inspection fast path.
- Autonomous states: `needs-evidence`, `needs-fix`, `retry-fix`, `needs-reproduction`, `changed-failure`, `fixed`, `budget-exhausted`, `blocked`. Do not invent or partially copy serialized state.
- A single-thread `stopped` event is not an all-thread freeze; the bridge attempts bounded pauses of remaining threads before triage.
- Repeated `0x0` across frames is weak provenance; distinctive poison values repeated across frames are stronger.

## Documentation

In the project repository (not shipped inside the npm package):

- `docs/runtime-debugging-v2.md` — full runtime-v2 evidence and safety model.
- `docs/differential-debugging.md` — differential evidence model and GDB regression coverage.
- `docs/adapter-capabilities.md` — bridge capability matrix per adapter.
- `docs/hang-debugging.md`, `docs/tutorial-cpp-crash-debugging.md`, `docs/tutorial-windows-minidump.md` — guided walkthroughs.
