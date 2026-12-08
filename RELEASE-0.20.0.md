# Qwen DAP MCP 0.20.0 — deep-audit hardening release

This release completes the v0.20.0 roadmap for [spk-c/Qwen-dap-mcp](https://github.com/spk-c/Qwen-dap-mcp): every task from the 2026-11-28 deep code audit and the roadmap (P0–P4) was worked through with red/green/commit cycles, regression tests and measured evidence. The focus is correctness, security, stability and performance — no native debugger runtime feature was removed.

## Highlights

- **Hardened DAP core:** fail-fast lifecycle lock, detach/terminate contract, transport retirement on stdout pipe errors, `sessionId`-based tool routing and MCP cancellation wired into DAP operations.
- **Re-audit hardening (N-1…N-5):** zombie-child cleanup with a `readyConfirmed` readiness flag in the `rr` replay adapter, aggregate operation deadlines for timeline and progress-probe sampling, a sticky terminal-event tracker that keeps `exited`/`terminated` evidence past the 200-event history cap, `\$` escape support in the inspect-only CodeLLDB dump policy, and shared strict base64 memory decoding; a final-review follow-up resolves relative adapter paths against the spawn cwd, a first-CI-run follow-up confirms a readiness pattern observed during the final poll interval, aligns the POSIX spawn-hint test with the `ENOEXEC` format error and sets `kernel.perf_event_paranoid=1` in the `rr` CI job, a second-CI-run follow-up adds a spawn-confirmation window (early child exits reject `start()` with an actionable detail), replays window events to late `waitForEvent` callers and skips the `rr` E2E tests with a concrete reason when the runner lacks a hardware PMU, and a third-CI-run follow-up builds rr 5.10.0 from source (Ubuntu noble only ships 5.7.0, whose CPUID table predates Granite Rapids) and probes one real record so unrecognized host CPUs skip with the concrete rr output.
- **Cross-platform adapter spawning:** JavaScript adapters now run through the Node runtime on every platform (fixes Windows `EFTYPE`/`EINVAL`), with actionable spawn diagnostics and complete CodeLLDB search paths.
- **Extension self-sufficiency:** the Qwen extension bundles its runtime dependencies and starts without a separate npm install.
- **Security:** log redaction (JWTs, URL userinfo, session keys), schema-bounded tool inputs, bounded JSON depth/hypotheses, HOL Guard sanitization, and a policy matrix for profiles, toolsets, child opt-in, remote allowlist and inspect-only DAP policy; CodeLLDB dump path quoting escapes backslash, quote and dollar in one pass (CodeQL `js/incomplete-sanitization` fix). `npm audit` reports 0 advisories.
- **Quality gates:** 449 tests (438 pass, 11 environment-gated skips), coverage thresholds raised to 70 % lines / 76 % functions / 80 % branches (measured 86.79 / 88.36 / 83.38), seeded 100+ lifecycle stress suite, native `rr` and Windows minidump E2E, transport/workflow/hotspot benchmarks.
- **CI and supply chain:** all 10 workflows SHA-pinned with explicit timeouts; dependencies bumped within range (MCP SDK 2.5.0, zod 4.6.7, @types/node 26.6.11); reproducible build verified (`git diff --exit-code -- dist src` after a double build) and the tarball smoke test installs and handshakes from the published archive.

## Breaking changes

None. Only additive output fields (`instructionMatch`, new hypothesis `kind` values such as `non-crash-stop`, the `instruction-pointer-unparsed` finding type); clients parsing these strictly should tolerate unknown values.

Full details: [CHANGELOG.md](https://github.com/spk-c/Qwen-dap-mcp/blob/main/CHANGELOG.md) and the progress journal `ROADMAP-PROGRESS.md`.

## Install

```bash
qwen extensions install @slp-dev1/qwen-dap-mcp
```

For other stdio MCP clients use `npx -y @slp-dev1/qwen-dap-mcp`. Node.js 20+ and a separately installed compatible native debugger (GDB, LLDB `lldb-dap`, CodeLLDB or `rr`) are required.

Please check the [npm package](https://www.npmjs.com/package/@slp-dev1/qwen-dap-mcp) for the currently published version before assuming this release is live.

See [the documentation](https://github.com/spk-c/Qwen-dap-mcp/blob/main/docs/README.md), [the changelog](https://github.com/spk-c/Qwen-dap-mcp/blob/main/CHANGELOG.md), and [the security policy](https://github.com/spk-c/Qwen-dap-mcp/blob/main/SECURITY.md).