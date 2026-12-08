# Qwen DAP MCP — Projekt-Kontext

## Projektübersicht

`@slp-dev1/qwen-dap-mcp` (v0.19.4, Apache-2.0) ist ein lokaler **DAP → MCP Bridge**:
MCP-Coding-Agents (Qwen Code, Claude Code, Codex CLI, Gemini CLI, …) steuern damit
echte nativ-Debugger über das Debug Adapter Protocol — für C/C++-Crashes,
Hangs/Deadlocks, Windows-Minidumps, Core-Dumps, Differentiell-Analyse und
begrenzte Fix/Verify-Workflows.

- **Node.js ≥ 20**, reines ESM (`"type": "module"`), TypeScript `strict` (ES2022 / NodeNext).
- **Laufzeit-Dependencies:** `@modelcontextprotocol/server`, `@vscode/debugprotocol`, `zod`.
- **Einstieg:** `src/index.ts` → `dist/index.js`. Ohne Argumente stdio-MCP-Server;
  `--help` / `--version` für CLI-Ausgaben.
- **Adapter:** CodeLLDB, LLVM `lldb-dap`, GNU GDB DAP, `rr` (Record/Replay).
  Ein nativer Debugger muss separat installiert sein — das Paket ist eine Brücke, kein gebündelter Debugger.
- **Qwen-Extension:** `qwen-extension.json` startet `node dist/index.js`;
  gebündelter Skill `skills/native-runtime-debug/`.
- **Maintainer-Fork** von `spk-c/Qwen-dap-mcp`; npm published via OIDC Trusted Publishing.
  GitHub `main` kann ahead von npm sein (`README-FORK-CHANGES.md`).

## Architektur und Verzeichnisse

| Pfad | Inhalt |
| --- | --- |
| `src/**/*.ts` | **Maßgebliche Implementierung** (52 Module). Hier wird editiert. |
| `src/**/*.js`, `dist/**/*.js` | **Generierte Spiegel** (tsc-Ausgabe, Rückspiegelung nach `src/`) — niemals von Hand editieren. |
| `src/adapters/` | `codelldb`, `codelldb-dump`, `gdb-dap`, `lldb-dap`, `rr`, `rr-replay` |
| `src/dap/` | DAP-Kern: `connection`, `session`, `guarded-session`, `session-registry`, `request-policy`, `hol-guard-policy`, `symbol-health`, `environment`, `errors`, `operation-context`, `postmortem-normalization` |
| `src/tools/` | Tool-Registrierung pro Tier (`register-*-tools.ts`) sowie `runtime-v2`, `advanced-runtime`, `hang-diagnostics`, `value-tracing`, `find-writer`, `run-to-stop`, `child-debug`, `session-routing`, `tool-annotations`, `agent-output`, `agent-diagnostics` |
| `src/diagnostics/` | `symbol-doctor`, `hang-analysis`, `runtime-diff`, `autonomous-cycle`, `intelligent-diagnosis`, `address-parser`, `analyze-snapshot`, `path-normalization` |
| `src/*.ts` (Wurzel) | `server`, `toolset`, `security-profile`, `remote-endpoint`, `local-path`, `logger`, `evidence-bundle`, `version` |
| `test/*.test.mjs` | `node --test`-Suiten; importieren die generierten `src/*.js`-Spiegel |
| `scripts/` | `build.mjs` (tsc + Spiegelung), `check-*.mjs`-Gates, `demo-native-crash.sh`, `hol-guard-dap-policy.py` |
| `fixtures/` | `fake-dap-adapter.mjs`, `fault-injection-dap-adapter.mjs` — Tests ohne echten Debugger |
| `integration/` | Native E2E-Skripte (GDB/LLDB/CodeLLDB, Minidump, rr, Remote-GDB) |
| `benchmark/` | `dap-transport.mjs` (`npm run bench:transport`) |
| `docs/` | Themen-Doku: `toolsets.md`, `hol-guard.md`, Plattform-Guides, Tutorials, Bug-Audit-Reports |
| `examples/clients/` | Getestete MCP-Client-Konfigurationen (Codex TOML etc.) |
| `.qwen/skills/auto-skill-deep-audit-runbook/` | Projekt-Skill „deep-audit-runbook" für den Deep-Bug-Check des Repos |

## Build, Test und Gates (verifiziert)

```bash
npm ci                  # Abhängigkeiten installieren
npm run build           # tsc src→dist (js + d.ts), dann JS-Spiegel nach src/ zurückspiegeln;
                        # bricht ab, wenn nicht exakt 52 Module gebaut werden
npm test                # node --test über test/*.test.mjs
npm run check           # Gesamtoracle: build + check:types + check:strict-budget + test + check:docs + check:package
npm run test:coverage   # Node-Coverage; Minima: 70 % Zeilen / 76 % Funktionen / 80 % Branches
npm run test:clients    # MCP-Client-Handshake-Smoke-Tests (Claude/Codex/Gemini-Identities)
npm run bench:transport # DAP-Transport-Benchmark
node dist/index.js --help   # Stdio-Einstieg ohne Debugger testen
```

Gate-Skripte im Detail:

- `check:types` — alle 52 `.ts`-Module müssen ohne `@ts-nocheck` sein.
- `check:strict-budget` — `tsc --strict --noEmit` mit **null** Fehlern; `strict: true` in `tsconfig.json` ist Pflicht.
- `check:docs` — README-Links validieren; relative Dateilinks im README sind verboten (README geht nach npm ohne `docs/`).
- `check:package` / `check:pack` — Package-Inhalt bzw. Tarball-Check.

CI (`.github/workflows/ci.yml`): Ubuntu + Windows × Node 20/22/24, `npm run check`,
`npm run check:pack`, und als Gate `git diff --exit-code -- dist src` —
**der committete Build muss synchron zum Source bleiben.**
Weitere Workflows: `native-debug.yml`, `windows-minidump.yml`, `macos-native.yml`,
`remote-debug.yml`, `postmortem.yml`, `codeql.yml`, `client-cli.yml`, `release.yml`
sowie `authenticated-client-e2e.yml` (manuell, kostenpflichtig, nicht Teil von CI).

## Wichtige Konventionen

1. **Nur `src/**/*.ts` editieren**, danach `npm run build`. `dist/**/*.js` ist
   generiert und wird als npm-Paket gebündelt (`files: dist`); `src/**/*.js` ist
   der Kompatibilitätsspiegel fürs Repo (npm-Paket enthält nur `dist/`) —
   Hand-Edits gehen bei beiden verloren.
2. **ESM mit expliziten `.js`-Import-Spezifizieren** (NodeNext):
   `import { logger } from './logger.js'` auch für `logger.ts`.
3. **Tests:** `node:test` + `node:assert/strict`, Dateien `test/*.test.mjs`,
   Regressions-Suiten nach `*-regression.test.mjs` benennen. Import aus `../src/*.js`.
4. **Keine echten Debugger-Prozesse in Unit-Tests:** Fixtures und Mocks verwenden
   (`fixtures/fake-dap-adapter.mjs`, `fixtures/fake-dap-adapter-rich.mjs` mit
   Verhaltens-Flags, Fault-Injection-Adapter); native Debugger-E2E
   laufen separat in CI gegen eigene/autorisierte Ziele. JS-Adapterdateien
   (`.mjs`/`.cjs`/`.js`) werden über `process.execPath` gespawned.
5. **Versionierung:** Version steht in `package.json` (`src/version.ts` liest sie per
   `createRequire`); `qwen-extension.json` parallel halten; `CHANGELOG.md` bzw.
   `RELEASE-*.md` aktualisieren.
6. **Commit-Stil:** Conventional Commits (`fix(dap):`, `fix(diagnostics):`, `docs:`,
   `test:`), bei PR-Merges mit PR-Nummer am Ende (`(#74)`).
7. **Nicht committen** (CONTRIBUTING.md): Memory Dumps, Kunden-Code, Tokens, lokale
   Workstation-Health-Reports, persönliche MCP-Konfiguration.
8. **LF/CRLF-Falle:** `.gitattributes` setzt `* text=auto`; nach einem Build zeigen
   `git status` oft reine Zeilenenden-Churn in `src/*.js`/`dist/*.js`. Mit
   `git diff --ignore-cr-at-eol --stat` prüfen, ob echter Content-Drift vorliegt,
   bevor man ihn als Regression einstuft.
9. **Tool-Tiers:** Default `agent` (kompakte Kern-Workflows, ~18 Tools), `forensics`
   (Dump-/Trace-/Diagnose-Workflows), `full` (manuelle DAP-Befehle: Breakpoints,
   Watchpoints, Evaluate, Memory, Step) — via `QWEN_DAP_MCP_TOOLSET`.

## Server-Konfiguration (Env-Variablen)

| Variable | Werte / Bedeutung |
| --- | --- |
| `QWEN_DAP_MCP_TOOLSET` | `agent` (default) \| `forensics` \| `full` |
| `QWEN_DAP_MCP_PROFILE` | `inspect` \| `local-debug` (default) \| `advanced` |
| `QWEN_DAP_MCP_DAP_POLICY` | `standard` \| `inspect-only` (Alias `read-only`) — schreibarmer Transport |
| `QWEN_DAP_MCP_HOL_GUARD` | `on/off/true/false/1/0` — Action-Approvals via `scripts/hol-guard-dap-policy.py`; plus `QWEN_DAP_MCP_HOL_GUARD_TIMEOUT_MS` (100…Max) und `QWEN_DAP_MCP_HOL_GUARD_PYTHON` |
| `QWEN_DAP_MCP_REMOTE_DEBUG_HOSTS` | Exakte Allowlist vertrauenswürdiger Remote-Hosts (default nur Loopback; Suffix-Matching bewusst nicht) |
| `QWEN_DAP_MCP_CHILD_DEBUG` | `1` aktiviert Child-Adoption (fail-closed `startDebugging`-Requests) |
| `QWEN_DAP_MCP_SYMBOL_SERVERS` | Konfigurierte Symbol-Resolver |
| `QWEN_DAP_MCP_LLVM_READOBJ` / `QWEN_DAP_MCP_LLVM_PDBUTIL` | Explizite Pfade für Symbol-Inspektion (`symbol-doctor`) |

## Doku-Map

- `README.md` — Quick Start, Client-Setup, Kompatibilitätsmatrix, Sicherheits-Philosophie.
- `docs/README.md` — Dev-/Security-Überblick, Coverage-Status, Issue-#68-Historie.
- `docs/toolsets.md`, `docs/hol-guard.md` — Tool-Tiers und Sicherheitsmodell.
- `docs/bug-audit-2026-11-04.md`, `docs/bug-audit-2026-11-28.md` — Deep-Audit-Reports.
- `docs/typescript-migration.md` — TS-Migrationsstatus (strict, 0-Fehler-Gate).
- `docs/CODELLDB_WINDOWS.md`, `docs/macos.md`, `docs/gdb-dap.md`, `docs/lldb-dap.md` — Plattform-Guides.
- `CONTRIBUTING.md` — Beitrageregeln (npm ci, check, CI, keine Dumps/Tokens committen).