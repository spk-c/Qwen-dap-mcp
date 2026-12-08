# Changelog

## [0.20.0] - 2026-12-08 — Deep-audit hardening release

Maintenance release driven by the 2026-11-28 deep code audit (`docs/bug-audit-2026-11-28.md`) and the v0.20.0 roadmap. Focus: correctness, security, stability and measured performance. No native debugger runtime feature was removed.

### Features and behavior

- The Qwen extension now bundles its runtime dependencies and starts with `node dist/index.js` without a separate npm install.
- JavaScript adapters (`.mjs`/`.cjs`/`.js`) are spawned through the Node runtime on every platform, fixing Windows `EFTYPE`/`EINVAL` spawn failures.
- `debug_status` and `debug_threads` route by `sessionId`; MCP cancellation is wired into DAP operations.
- Spawn diagnostics surface actionable adapter-start failures and complete the CodeLLDB searched paths.
- Fail-fast lifecycle lock, detach/terminate contract, and transport retirement on stdout pipe errors.
- Evidence serialization handles BigInt and circular payloads safely; crash-family classification orders by specificity; postmortem exceptions normalize safely; runtime-diff path normalization converges on the shared normalizer; thread timelines diff by absolute event sequence.
- Re-audit hardening (N-1…N-5): the `rr` replay adapter clears its child handle on spawn errors instead of leaving a zombie that blocks the next `start()`, and reports a `readyConfirmed` readiness flag; timeline and progress-probe sampling loops run under an aggregate operation deadline; a sticky terminal-event tracker keeps `exited`/`terminated` evidence alive past the 200-event history cap; strict base64 memory decoding is shared between the debug-tool registrations and the runtime workflows. A final-review follow-up resolves relative adapter paths against the spawn cwd, so the Node-runtime normalization also applies to adapters started with a relative path and a custom working directory. A first-CI-run follow-up confirms a readiness pattern observed during the final poll interval of the configured timeout (the wait is bounded by `readyTimeoutMs`, not by the polling granularity), aligns the POSIX spawn-hint regression test with the `ENOEXEC` format error, and sets `kernel.perf_event_paranoid=1` in the `rr` CI job so `rr record` can use unprivileged perf events on Ubuntu 24.04 runners. A second-CI-run follow-up adds a short spawn-confirmation window after the `spawn` event (early child exits — including the silent glibc `posix_spawn` exec failure surfacing as exit 127 — now reject `start()` with an actionable detail), replays events emitted during that window to late `waitForEvent` callers, and skips the `rr` record/replay end-to-end tests with a concrete reason when the runner exposes no hardware PMU. A third-CI-run follow-up builds rr 5.10.0 from source in the Linux `rr` job — Ubuntu noble only ships rr 5.7.0, whose static CPUID table predates Granite Rapids (`0xa06d0`) and hard-FATALs on it during record initialization — and probes one real record so hosts whose CPU microarchitecture rr does not recognize skip the record/replay tests with the concrete rr output.

### Security

- Logger redacts JWTs, URL userinfo and session keys, and warns on invalid log levels.
- Every MCP tool input array is bounded at the JSON schema boundary; JSON depth and hypothesis counts are bounded; HOL Guard array sanitization inherits key context and unifies redaction digests.
- Policy matrix coverage for profiles, toolsets, child opt-in, the remote host allowlist and the inspect-only DAP policy.
- The inspect-only DAP policy accepts the `\$` path escapes the CodeLLDB dump generator emits (generated configurations with `$` in the dump path stay inspect-only) while remaining fail-closed for unknown escapes and trailing junk.
- The CodeLLDB dump path quoting escapes backslash, quote and dollar in one pass (CodeQL `js/incomplete-sanitization` fix), so Windows-style paths reach the LLDB command as escaped `\\` pairs and every dollar stays literal.
- `npm audit`: 0 advisories at release time.

### Testing, coverage and benchmarks

- Test suite grown to 449 tests (438 pass, 11 environment-gated skips) including a rich fake-DAP fixture adapter with 17 behavior switches covering real session runtime paths and the `debug_adopt_child` handler.
- Coverage thresholds raised to 70 % lines / 76 % functions / 80 % branches (measured 86.79 / 88.36 / 83.38 respectively).
- Seeded stress suite with 100+ adapter lifecycles and bounded resource tracking; native `rr` record/replay E2E; Windows minidump E2E on non-CodeLLDB hosts; opt-in local model E2E with structured Qwen trace verification.
- Transport benchmark with warmup, repeats, p99, CPU/RSS and baseline comparison; end-to-end workflow benchmark; bridge-side evidence hotspot profiling.

### CI and dependencies

- All 10 GitHub Actions workflows pinned by commit SHA with explicit job timeouts.
- Dependencies bumped within existing ranges: `@modelcontextprotocol/server` 2.4.0 → 2.5.0, `zod` → 4.6.7, `@types/node` → 26.6.11; the package tarball gate now whitelists the transitively bundled `@opentelemetry/api`.
- The committed build stays synchronized (`git diff --exit-code -- dist src` after a double build).

### Breaking changes

- None. Additive output fields only (`instructionMatch`, new hypothesis `kind` values such as `non-crash-stop`, and the `instruction-pointer-unparsed` finding type); clients parsing these lists strictly should tolerate unknown values.

## [0.19.4] - 2026-11-03 — MCP discovery and native debugger demo

- Updated official MCP Registry title/description to explicitly describe Claude Code, Codex CLI, Qwen Code, local stdio MCP, C/C++, GDB/LLDB/CodeLLDB, crash, hang and dump debugging.
- Added an honest, accessible vector workflow illustration, a reproducible Linux GDB crash → evidence → temporary fix → verification script and step-by-step demo guide.
- Integrated the real GDB demo in the native Linux CI workflow; added canonical source/npm/official-registry links and a directory-ready maintained-fork listing.
- Synced package, lockfile, Qwen extension and registry metadata to 0.19.4. No native debugger runtime behavior changes.

## [0.19.3] - 2026-11-02 — Multi-client MCP integration

- Documented Claude Code, OpenAI Codex CLI/IDE, Gemini CLI, Cursor and VS Code Copilot local stdio setup with explicit cloud/local security boundaries.
- Added example MCP configurations for each client, client-identity stdio initialize/tools-list smoke tests and a dedicated `npm run test:clients` entrypoint.
- Updated README and npm keywords to reflect cross-client compatibility; no change to the native debugger runtime or supported adapters.


## [0.19.2] - 2026-11-02

### Discovery and documentation

- Reworked README opening and use-case navigation for native crash, hang and postmortem MCP debugging.
- Added focused C/C++ crash, Windows minidump and GDB/LLDB DAP setup tutorials.
- Added `mcpName` and a versioned `server.json` for the maintained `io.github.spk-c/qwen-dap-mcp` MCP Registry namespace.
- Prepared OIDC-backed release automation to publish npm metadata to the official MCP Registry after the npm artifact is available.
- Included updated package and extension discovery descriptions; no runtime debugger behavior changes in this release.


## Historical development tooling updates

- Completed full strict TypeScript migration of all 51 runtime modules (PRs #52–#56; zero strict diagnostics); restored precise documentation after earlier release notes described the in-progress migration.
- Updated GitHub Actions checkout/setup-node/CodeQL major versions and development-only typing/compiler dependencies. No new package has been published for these unreleased changes.

## 0.19.1 — npm publishing and documentation

- Updated the npm-facing README with current Qwen Code/npm install instructions, stdio MCP configuration, debugger prerequisites, security profiles, TypeScript migration limitations, and working GitHub documentation links.
- Reconnected the maintained fork to the `@slp-dev1/qwen-dap-mcp` package name and synchronized the npm lockfile and extension metadata.
- Prepared a manually triggered GitHub Actions release with npm Trusted Publishing (OIDC) and updated release integrity checks.
- No native-debugger runtime functionality changed in this patch.

## 0.19.0

- Rebuilt editable JavaScript sources after the imported TypeScript project was unavailable.
- Added Windows/Linux native C++ integration tests for GDB, LLDB-DAP, and CodeLLDB, real Linux core dumps (including GDB 18.1), Windows minidumps and loopback gdbserver remote debugging.
- Strengthened DAP request/response validation, adapter generations and evidence file handling.
- Added source-map and source/build cleanup, generated JS declarations, missing docs and MCP stdio/security regression tests.
- Added CodeQL, Dependabot, a committed npm lockfile, reproducible `npm ci` and actual package-tarball smoke tests.
- The fork package is marked private to avoid publishing into an upstream-owned npm scope.

**Publication:** The GitHub release is created only after a manual, CI-gated workflow. See `docs/publishing.md` and the Releases page for publication status.

## 0.18.2 — initial imported runtime

Initial fork snapshot of compiled DAP-to-MCP bridge; original TypeScript sources were not included.
