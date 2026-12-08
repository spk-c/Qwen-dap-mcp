# ROADMAP-PROGRESS — Journal v0.20.0

Laufendes Journal der Roadmap-Abarbeitung (`roadmap.md`, Stand 2026-12-08).
Format pro Aufgabe: ID, Status, betroffene Dateien, Commit-SHA, Testkommando, Exit-Code, Testergebnis, Plattform, offene Risiken.

**Plattform:** Windows 10 x64 (Build 10.0.19045, 22H2) — lokale Maschine.
**Remote:** origin = https://github.com/spk-c/Qwen-dap-mcp.git (keine Zugangsdaten im Journal).

---

## P0 — Arbeitsbasis, Baseline, bestehende Fixes

### P0.01 — Repository sichern und orientieren

- **Status:** abgeschlossen
- **Baseline-SHA:** `c6e4cd528632062504d1b3c14c7ed742887bf262` (main, 14 Commits vor origin/main)
- **Arbeitsbranch:** `roadmap/v0.20.0` (neu von HEAD erzeugt)
- **git status:** working tree sauber (getrackte Dateien), 5 untracked Einträge:
  - `.lsp.json` — lokale LSP-Konfiguration (P0.05: Commit-Entscheidung offen)
  - `.qwen/` — Projekt-Skills/Konfiguration (P0.05: Commit-Entscheidung offen)
  - `QWEN.md` — Projektkontext (P0.05: Commit-Entscheidung offen)
  - `docs/bug-audit-2026-11-28.md` — Deep-Audit-Report F-1–F-48 (historisches Dokument)
  - `roadmap.md` — aktueller Arbeitsplan
- **Lokale Commits (14, erhalten):** 24cbb3e, 48bd154, 9db17f5, 7b10396, c269a6b, a53c255, ca548bd, a5becf0, bc7d1e1, 8641ab8, aaeb22f, 9a5f726, fd3a2db, c6e4cd5
- **Testkommando:** — (nur Git-Operationen)
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; keine fremden Änderungen verloren, kein destruktiver Git-Befehl ausgeführt.

### P0.02 — Toolchain und Umgebung erfassen

- **Status:** abgeschlossen (2026-12-08)
- **OS/Architektur:** Windows 10 x64 (Build 10.0.19045, 22H2), Shell cmd.exe (lokale Präferenz PowerShell 7 nicht relevant für Repo-Gates)
- **Node/npm:** node v26.12.1, npm 11.19.0 (engines: >=20 ✓)
- **TypeScript:** 7.0.2 (devDependency, `@types/node` 26.6.6)
- **Runtime-Dependencies installiert:** `@modelcontextprotocol/server@2.4.0`, `@vscode/debugprotocol@1.68.0`, `zod@4.6.7` — `npm ls --depth=0` ohne Fehler
- **Qwen Code CLI:** 0.29.6
- **Native Adapter:**
  - `lldb-dap` LLVM 22.1.8 (`C:\Program Files\LLVM\bin\lldb-dap.exe`) — verfügbar
  - `lldb` 22.1.8 / `clang` 22.1.8 (`C:\Program Files\LLVM\bin\`) — verfügbar
  - GDB — **nicht in PATH** (Windows-Host; CodeLLDB-Extension separat)
  - `rr` — nicht verfügbar (Linux-only, erwartet)
- **Python (HOL Guard):** `python` 3.11.9, `python3` 3.14.7 — beide im PATH; `QWEN_DAP_MCP_HOL_GUARD_PYTHON` bei Bedarf setzbar
- **Git:** 2.55.0.windows.3
- **Lokale LSP-Konfiguration:** `.lsp.json` + `scripts/setup-lsp.mjs`, `scripts/lsp-launch.mjs`, `scripts/check-lsp.py` (untracked, mit mehreren `.bak`-Dateien) — lokale Werkzeuge, keine Projektgates; Commit-Entscheidung bei P0.05
- **Fehlende optionale Tools separat:** GDB (Windows), rr, CodeLLDB-Extension — native E2E-Tests laufen hier primär über lldb-dap 22.1.8
- **Testkommando:** — (nur Umgebungs-Erfassung)
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** GDB/rr-Fixtures nicht lokal prüfbar → native Workflows teils nur über lldb-dap verifizierbar; bei P3.08/P3.09 dokumentieren.

### P0.03 — Aktuelle vollständige Baseline

- **Status:** abgeschlossen (2026-12-08), alle Messungen auf Branch `roadmap/v0.20.0` @ `c6e4cd5`, Windows 10 x64, node v26.12.1
- **`npm run check`:** Exit 0 — Build 52 Module + JS-Spiegel; `check:types` 52/52 ohne `@ts-nocheck`; `check:strict-budget` 0 Diagnosen; Tests **234 Total / 228 pass / 0 fail / 6 skipped** (3,65 s); `check:docs` 41 README-Links OK; `check:package` v0.19.4, 52 Module-Spiegel OK
- **`npm run check:pack`:** Exit 0 — Tarball `slp-dev1-qwen-dap-mcp-0.19.4.tgz`, 112 Archiv-Dateien, Manifest + Executiv verifiziert
- **`npm run test:coverage`:** Exit 0 — **75,00 % Zeilen / 80,54 % Funktionen / 80,09 % Branches** (Gates 68/74/79 eingehalten, deutlich darüber; historische Linux-Werte 72,35/79,03/81,11 nicht mit Windows-Werten vergleichbar)
- **`npm run test:clients`:** Exit 0 — 6/6 Client-Handshake-Tests bestanden (0,53 s)
- **`npm run bench:transport`:** Exit 0 — synthetischer DAP-Frame-Parser, 1000 Iterationen, p50 0,0026 ms, p95 0,0062 ms, RSS 58,8 MB (Referenzwert für P3.12-Vergleich Baseline→RC)
- **Einstiegspunkt:** `node dist/index.js --version` → 0.19.4; `--help` korrekt (Exit 0)
- **RSS/Zeit:** Testsuite-Laufzeit ~3,7 s; Prozess-RSS im Benchmark 58,8 MB; kein OOM/Hang
- **Abweichung zur alten Roadmap:** Testanzahl jetzt 234 (nicht 205 vom 05.12.) — 29 neue Tests durch die 14 Fix-Commits added
- **Plattform:** win32
- **Offene Risiken:** keine; Baseline stabil, alle Gates grün.

### P0.04 — 14 vorhandene Fix-Commits prüfen

- **Status:** abgeschlossen (2026-12-08)
- **Testnachweis je F-ID** (alle Gruppen auf `roadmap/v0.20.0` @ `c6e4cd5`, Exit 0):
  - **F-1** `48bd154` Dot-Segment-Normalisierung (`src/diagnostics/path-normalization.ts`) → `safety-regression` +12 Zeilen Test
  - **F-2** `9db17f5` Writer-Waiter-Rejection → `find-writer-regression` +69 Zeilen Test
  - **F-3** `7b10396` Watch-Cleanup bei fehlgeschlagenem Post-Stop-Snapshot (`src/tools/find-writer.ts`) → `find-writer-regression` +7 Zeilen
  - **F-4** `c269a6b` Postmortem-Guards für evaluate/Breakpoint-Familie (`src/dap/guarded-session.ts`) → `safety-regression` +14 Zeilen
  - **F-5** `fd3a2db` Thread-Stop an OperationContext gebunden → `thread-stop-wait-regression` +68 Zeilen
  - **F-6** `a53c255` Reverse-Request-Isolation → `transport-regression` +30 Zeilen
  - **F-7** `c6e4cd5` Timeline-Diff über absolute Event-Seq → `thread-timeline-regression` +96 Zeilen
  - **F-8** `ca548bd` Signed-Hex-Parser (`src/diagnostics/address-parser.ts`) → `address-parser-regression` +8 Zeilen
  - **F-10/F-11** `a5becf0` Runtime-v2-Session-/Toolverträge → `tool-lifecycle-regression` +109 Zeilen
  - **F-12** `bc7d1e1` rr-Readiness-Timeout → `rr-subprocess-regression` +48 Zeilen
  - **F-13** `8641ab8` Run-to-stop-Timing nach Launch → `run-to-stop-regression` +51 Zeilen
  - **F-14** `aaeb22f` Fataler stdio-Exit → `stdio-fatal-exit-regression` +66 Zeilen
  - **F-15** `9a5f726` Gemeinsame Pfadnormalisierung → `runtime-diagnostics-regression` +11 Zeilen
- **Ausgeführte Testgruppen:** Batch 1 (`address-parser`, `find-writer`, `safety`, `transport`, `rr-subprocess`, `runtime-v2`) = **47 Tests, 42 pass, 0 fail, 5 skip, Exit 0**; Batch 2 (`tool-lifecycle`, `run-to-stop`, `stdio-fatal-exit`, `thread-stop-wait`, `thread-timeline`, `runtime-diagnostics`) = **32 Tests, 32 pass, 0 fail, Exit 0**. Die 5 Skips sind adapter-/umgebungsabhängige Fälle (vollständige Suite: 6 Skips von 234).
- **EOL-Gate (DX, `24cbb3e`):** `.gitattributes` pinnt `* text=auto eol=lf`; nach frischem Build ist `git diff --exit-code -- dist src` leer (BUILD_DRIFT_CLEAN) — keine Zeilenenden-Churn mehr.
- **F-29-Status bestätigt:** alle fünf Junk-Dateien (`$null`, `!forensicsSet...`, `(i+1)+'`, `console.log('version.ts`, `{`) existieren nicht mehr im Repo-Root; keine junk-getrackten Dateien (`git ls-files`-Scan leer). F-29 = bereinigt, kein Further Action nötig.
- **Fehlende Fälle:** alle 13 Code-Commits bringen eigene Regressionstests mit; keine Lücke festgestellt.
- **Testkommando:** `node --test test/<gruppe>.test.mjs` (2 Bände), `git diff --exit-code -- dist src`
- **Exit-Codes:** 0 / 0 / 0
- **Plattform:** win32
- **Offene Risiken:** keine; Fix-Commits verifiziert, Tests grün, EOL stabil.

---
