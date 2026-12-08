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
  - **F-10/F-11** `bc7d1e1` Runtime-v2-Session-/Toolverträge → `tool-lifecycle-regression` +109 Zeilen
  - **F-12** `a5becf0` rr-Readiness-Timeout → `rr-subprocess-regression` +48 Zeilen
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

### P0.05 — Audit-Inventar synchronisieren

- **Status:** abgeschlossen (2026-12-08)
- **Commit-Entscheidung untracked Dateien** (Secret-Scan: keine Tokens/Passwörter in QWEN.md, .lsp.json, scripts/, .qwen/):
  - `da92269` `chore(lsp)`: `.lsp.json`, `scripts/lsp-launch.mjs`, `scripts/setup-lsp.mjs`, `scripts/check-lsp.py`, `docs/lsp-setup.md`, `.gitignore`-Erweiterung — portables User-Arbeitspaket (2026-12-08 auf Windows verifiziert laut docs/lsp-setup.md)
  - `078f745` `docs`: `docs/bug-audit-2026-11-28.md` (historisches Dokument), `roadmap.md`, `ROADMAP-PROGRESS.md`, `QWEN.md`, `.qwen/skills/auto-skill-deep-audit-runbook/SKILL.md`
  - `.qwen/skill-curator.json` = lokaler Tool-State (Nutzungszeiten) → nicht committet, via `.gitignore` (`/.qwen/skill-curator.json`) erfasst
  - `.bak.*`-Dateien und `compile_commands.json` bereits über bestehende `.gitignore`-Regeln abgedeckt
- **Working Tree nach Commits:** sauber (nur ignorierte Einträge), Branch `roadmap/v0.20.0` @ `078f745`
- **Statusmatrix F-1–F-48** (aktuelle Dateipfade; Auditbericht bleibt historisches Dokument):

**Behoben durch lokale Fix-Commits (14, alle mit Regressionstest, P0.04):**

| ID | Schwere | Commit | Aktueller Pfad | Test |
|---|---|---|---|---|
| F-1 | P1 | 48bd154 | `src/diagnostics/path-normalization.ts` | safety-regression |
| F-2 | P1 | 9db17f5 | `src/tools/find-writer.ts` | find-writer-regression |
| F-3 | P2 | 7b10396 | `src/tools/find-writer.ts` | find-writer-regression |
| F-4 | P2 | c269a6b | `src/dap/guarded-session.ts` | safety-regression |
| F-5 | P2 | fd3a2db | `src/dap/session.ts` | thread-stop-wait-regression |
| F-6 | P2 | a53c255 | `src/dap/connection.ts` | transport-regression |
| F-7 | P2 | c6e4cd5 | `src/diagnostics/runtime-v2.ts` | thread-timeline-regression |
| F-8 | P2 | ca548bd | `src/diagnostics/address-parser.ts` | address-parser-regression |
| F-10 | P2 | bc7d1e1 | `src/tools/runtime-v2.ts` | tool-lifecycle-regression |
| F-11 | P2 | bc7d1e1 | `src/tools/runtime-v2.ts` | tool-lifecycle-regression |
| F-12 | P2 | a5becf0 | `src/adapters/rr-replay.ts` | rr-subprocess-regression |
| F-13 | P2 | 8641ab8 | `src/tools/run-to-stop.ts` | run-to-stop-regression |
| F-14 | P2 | aaeb22f | `src/index.ts` | stdio-fatal-exit-regression |
| F-15 | P2 | 9a5f726 | `src/diagnostics/runtime-diff.ts` | runtime-diagnostics-regression |

**Bereinigt (1):** F-29 (P3, Junk-Dateien Repo-Root) — heute verifiziert: alle 5 Dateien weg, keine junk-getrackten Dateien.

**Offen (33, geplant in P1/P2):**

| ID | Schwere | Pfad (aktuell) | Aufgabe |
|---|---|---|---|
| F-9 | P2 | `src/tools/agent-diagnostics.ts` | P1.01 |
| F-16 | P2 | `src/diagnostics/intelligent-diagnosis.ts` | P1.02 |
| F-17 | P3 | `src/diagnostics/symbol-doctor.ts` | P2.01 |
| F-18 | P2 | `src/diagnostics/autonomous-cycle.ts` | P1.03 |
| F-19 | P2 | `src/diagnostics/runtime-v2.ts` + `address-parser.ts` | P1.04 |
| F-20 | P3 | `src/evidence-bundle.ts` (informationUri SLP-DEV1 → spk-c; heute bestätigt noch vorhanden) | P2.02 |
| F-21 | P3 | `src/logger.ts` | P1.05 |
| F-22 | P3 | `src/logger.ts` | P1.05 |
| F-23 | P3 | `src/server.ts` | P1.11 |
| F-24 | P3 | `src/tools/runtime-v2.ts:35` (Audit-Zeitpfad: `src/toolset.ts`) | P2.03 |
| F-25 | P3 | `src/evidence-bundle.ts` | P2.02 |
| F-26 | P3 | `src/evidence-bundle.ts` (O_NOFOLLOW `?? 0`; heute bestätigt noch vorhanden) | P1.06 |
| F-27 | P3 | `.gitignore` | P2.02 |
| F-28 | P3 | `README.md` (Modulzahl) | P2.02 |
| F-30 | P3 | `src/dap/postmortem-normalization.ts` | P2.04 |
| F-31 | P3 | `src/dap/hol-guard-policy.ts` | P1.07 |
| F-32 | P3 | `src/dap/session.ts` | P1.11 |
| F-33 | P3 | `src/adapters/lldb-dap.ts`, `codelldb.ts` | P2.01 |
| F-34 | P3 | `src/adapters/rr.ts`, `rr-replay.ts` | P1.11 |
| F-35 | P3 | `src/adapters/gdb-dap.ts` | P2.01 |
| F-36 | P3/SUSP. | `src/adapters/codelldb-dump.ts` | P1.08 |
| F-37 | P3 | `src/tools/advanced-runtime.ts` | P2.05 |
| F-38 | P3 | `src/tools/hang-diagnostics.ts` | P2.05 |
| F-39 | P3 | `src/tools/runtime-v2.ts` | P2.05 |
| F-40 | P3/SUSP. | `src/tools/value-tracing.ts` | P2.05 |
| F-41 | P3 | `src/tools/register-session-tools.ts` | P2.03 |
| F-42 | P3 | `src/tools/register-dump-tools.ts` | P1.08 |
| F-43 | P3 | `src/tools/child-debug.ts` | P1.08 |
| F-44 | P3/SUSP. | `src/tools/register-differential-tools.ts` | P1.08 |
| F-45 | P3 | `src/tools/register-lldb-dap-tools.ts` | P2.03 |
| F-46 | P3/SUSP. | `src/tools/register-gdb-dap-tools.ts` | P1.08 |
| F-47 | P3 | `src/diagnostics/analyze-snapshot.ts` | P2.04 |
| F-48 | P3 | `src/evidence-bundle.ts` | P1.06 |

- **Check:** 14 + 1 + 33 = 48 ✓ — kein Finding verloren, alle eindeutig einer Aufgabe zugeordnet.
- **Testkommando:** — (Git-/Doku-Operationen)
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** F-36/F-40/F-44/F-46 sind SUSPECTED — vor Fix zuerst reproduzieren (Roadmap-Vorgabe), nicht blind patchen.

---

## P1 — Korrektheit, Sicherheit und Lebenszyklus

### P1.01 — F-9 Dump-Modus korrekt aufräumen

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** `mode='dump'` in `src/tools/agent-diagnostics.ts` rief `openDump` + `diagnoseSnapshot` ohne Ownership-Wrapper auf; wirft die Diagnose nach erfolgreichem Open, blieb der Postmortem-Adapter offen (`resetCalls=0` im roten Test). `openDump` bereinigt seinen eigenen Adapter intern bereits (`adapterStarted`-Flag).
- **Fix:** Dump-Branch mit `dumpOpened`-Flag + try/catch + `resetOwnedSessionAfterFailure` (Muster derSibling-Branches gdb/lldb-dap/codelldb); genau ein Reset pro fehlgeschlagenem Call, Cleanup-Fehler verdecken den Originalfehler nicht.
- **Betroffene Dateien:** `src/tools/agent-diagnostics.ts` (+ generierte Spiegel), `test/agent-diagnostics-regression.test.mjs` (neu, 5 Tests)
- **Commit:** `37777f4` `fix(tools): reset the owned dump session when crash diagnosis fails after open`
- **Testkommando/Ergebnis:** `node --test test/agent-diagnostics-regression.test.mjs` → 5/5 pass (vorher 2/5, rot bestätigt); `npm run check` → **239 Tests, 233 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** Fault-Injection (leerer Stack → Diagnosefehler), Timeout-/Abbruch-Pfad (attach-Rejection), Doppeldisconnect (zwei Aufrufe = genau zwei Resets), Cleanup-Fehler, Validierungsfehler vor Adapterstart
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; kein verwaister Adapter, keine fremde Session beendet.

### P1.02 — F-16 Instruktionszuordnung und UNC

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** `currentInstruction` wählte die „nächste" Instruktion nur per absoluter Distanz (auch nach-IP-Instruktionen ohne Spannenbeleg) und meldete keine Zuordnungsqualität; `portableDirname` verlor UNC-Roots auf POSIX-Hosts (`path.dirname` behandelt `\\server\share\app.exe` als einen Filename).
- **Fix:**
  - `currentInstruction` liefert jetzt `{ instruction, match }` mit expliziter Qualität: `exact-address` (Adresse == IP), `address-span` (IP liegt in belegter `instructionBytes`-Spanne; ungerade/fehlende Bytes beweisen nie Coverage), `nearest-address` (Lücke; bei Gleichstand wird die Instruktion bei/vor der IP bevorzugt), `unverified` (IP fehlt/unparsbar → keine erfundene Crash-Instruktion).
  - `analyzeInstructionOperands` gibt das neue optionale Feld `instructionMatch` aus (kompatible Vertragserweiterung).
  - `portableDirname` nutzt `path.win32.dirname` für alle Backslash-Pfade (Drive + UNC) auf jedem Host; UNC-Root und Source-Mapping normalisieren über den gemeinsamen `normalizeDiagnosticPath` (F-15) zusammen.
- **Betroffene Dateien:** `src/diagnostics/intelligent-diagnosis.ts` (+ Spiegel), `test/intelligent-diagnosis-regression.test.mjs` (+7 Tests)
- **Commit:** `e86e17c` `fix(diagnostics): prove instruction assignment by address span and keep UNC roots portable`
- **Testkommando/Ergebnis:** `node --test test/intelligent-diagnosis-regression.test.mjs` → 26/26 pass (vorher 7 rot); `npm run check` → **246 Tests, 240 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** exakte IP, Spannen-Coverage, Lücke mit Tie-Break, fehlende/unparsbare IP, ASLR-64-Bit-Adressen, ungerade instructionBytes, UNC-Root-Inferenz (Windows-Guard; POSIX-Verhalten durch explizites `path.win32` abgesichert)
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** `instructionMatch` ist neues optionales Output-Feld — Clients sehen es erst nach Upgrade; keine Breaking-Änderung.

---

### P1.03 — F-18 Autonomous-Agent-State

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** `validateAutonomousAgentState` prüfte nur schemaVersion, iteration/maxIterations, Fingerprints, History-Länge und „impossible iteration“ — unbekannte Status, nicht-monotone History, ungültige phase/verdict/fingerprint/summary-Werte, fehlerhafte importierte Basen (rootBaseline/activeBaseline) und terminale Zustände ohne konsistente Abschluss-Verifikation liefen ungeprüft durch.
- **Fix:**
  - `STATE_STATUSES`, `HISTORY_PHASES`, `HISTORY_VERDICTS` und `HISTORY_FINGERPRINT_RE` spiegeln die zod-Schemas aus `src/tools/agent-diagnostics.ts` (Sync-Kommentar verankert).
  - Neues `validateBaselineShape(baseline, label)` prüft rootBaseline/activeBaseline: classification, crashLikely, faultFunction, projectFunction, projectLine (nicht-negative Integer), hypothesisKinds/suspiciousNames (String-Arrays), projectSourcePath (String wenn gesetzt).
  - History-Validierung: monotone nicht-fallende Iterationen, phase ∈ {diagnosis, verification}, Fingerprint `/^[0-9a-f]{8,64}$/`, Verifikations-Einträge verlangen verdict ∈ {fixed, not-fixed, changed-failure, inconclusive}, summary muss String sein.
  - Terminale Zustände (`fixed`, `budget-exhausted`, `blocked`) verlangen einen finalen Verifikations-Eintrag; `fixed` verlangt verdict `fixed`.
- **Betroffene Dateien:** `src/diagnostics/autonomous-cycle.ts` (+ generierte Spiegel), `test/autonomous-cycle-regression.test.mjs` (+4 Tests)
- **Commit:** `ef5d9c0` `fix(diagnostics): validate autonomous state enums, baseline shapes and terminal coherence`
- **Testkommando/Ergebnis:** `node --test test/autonomous-cycle-regression.test.mjs` → 22/22 pass; `npm run check` → **250 Tests, 244 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** unbekannter Status, nicht-monotone History, falsche phase/verdict/fingerprint/summary, terminaler Zustand ohne finale Verifikation, `fixed` mit falschem verdict, fehlerhafte importierte Basen (projectLine als String, hypothesisKinds nicht-Array, null), vollständiger Lebenszyklus bleibt gültig
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** ältere, gespeicherte States, die gegen die neuen Prüfungen verstoßen, werden jetzt explizit abgelehnt statt stillschweigend akzeptiert (bewusste Verschärfung gemäß DoD „invalid state rejected“); generierte Zyklenstates bleiben alle gültig (Lebenszyklus-Test).

---

### P1.04 — F-19 Modul-/Adresszuordnung

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** `parseModuleRange("0x1000-0x2000-0x3000")` ignorierte das dritte Hex-Segment und ordnete Adressen trotzdem dem (verkappt) ersten Zwei-Segment-Bereich zu; `analyzeStackIntegrity` zählte unparsbare IPs (`"???"`, Freitext) als `instruction-pointer-outside-known-modules`, obwohl die Module-Mitgliedschaft schlicht unbekannt ist.
- **Fix:**
  - `parseModuleRange` prüft jetzt strikt die Zwei-Segment-Form `^0x…-0x…$` (nach Backslash/Whitespace-Entfernung); mehrteilige oder anomalige Werte sind explizit unsupported (`undefined`) statt stumm gekürzt. BigInt-Vergleich bleibt erhalten (exakte 64-Bit-Grenzen, end-exklusiv).
  - `analyzeStackIntegrity` unterscheidet jetzt drei Fälle: IP fehlt → kein Befund; IP unparsbar → neuer Befundtyp `instruction-pointer-unparsed` (confidence `low`, Hinweis „unknown rather than proven out-of-module“); IP parsbar aber außerhalb → bestehender `instruction-pointer-outside-known-modules` (unchanged).
- **Betroffene Dateien:** `src/diagnostics/runtime-v2.ts` (+ generierte Spiegel), `test/runtime-v2-regression.test.mjs` (+5 Tests)
- **Commit:** `06844e0` `fix(diagnostics): strict two-segment module ranges and unknown instruction pointers`
- **Testkommando/Ergebnis:** `node --test test/runtime-v2-regression.test.mjs` → 19/19 pass (vorher 3 rot); `npm run check` → **255 Tests, 249 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** mehrteilige Range (3/4 Segmente, mit Whitespace, trailing `-`), LLDB-/GDB-/Windows-/Backtick-Formate, 64-Bit-Grenzen (exakter Vergleich, end-exklusiv, Unterlauf), unparsbare IP vs. außerhalb, fehlende IP bleibt stumm
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** `instruction-pointer-unparsed` ist ein neuer Befundtyp — Clients, die die Kind-Liste hart parsen, sollten unbekannte Typen tolerieren; keine Breaking-Änderung an bestehenden Feldern.

---

### P1.05 — F-21/F-22 Logging

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** `redactLogText` erfasste nur Bearer und eine feste Key-Liste — JWT-Triple (`eyJ…`), URL-Userinfo (`https://user:pass@host/`), `session`-/`jwt`-Schlüssel und Inline-Formen wie `session=…` leakten; `normalizeLogLevel` normalisierte ungültige `QWEN_DAP_LOG_LEVEL`-Werte still auf `info` ohne Diagnostik.
- **Fix:**
  - `redactLogText`: JWT-Regex (`eyJ….eyJ….…` → `[REDACTED]`), URL-Userinfo-Regex (`//user:pass@` → `//***@`), Key-Liste um `session` und `jwt` erweitert (auch Inline-`key=value`-Formen).
  - `isSensitiveLogKey`: `session` und `jwt` ergänzt — auch kompakt normalisierte Keys wie `sessionId` werden damit fail-closed redacted.
  - `normalizeLogLevel` gibt jetzt `LogLevel | undefined` zurück; `createLogger` emittiert bei ungültigem konfiguriertem Wert genau eine Warnung (`Unrecognized log level; falling back to info`, mit `provided`/`fallback`-Feldern) über denselben Sink und fällt sicher auf `info` zurück; ein werrender Sink bricht die Konstruktion nicht ab. stdout bleibt MCP-only (Default-Sink stderr).
- **Betroffene Dateien:** `src/logger.ts` (+ generierte Spiegel), `test/logger-security.test.mjs` (+4 Tests)
- **Commit:** `854d19e` `fix(logger): redact JWTs, URL userinfo and session keys; warn on invalid log level`
- **Testkommando/Ergebnis:** `node --test test/logger-security.test.mjs` → 5/5 pass (vorher 4 rot); `npm run check` → **259 Tests, 253 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** JWT in Feldern/Meldungen, URL-Userinfo (auch in Error-Causes), `session`/`sessionId`-/`jwt`-Keys, Inline-`session=…`, Fehler-Cause-Kette, ungültiger Options-Level, ungültige Env-Variable, gültige Level bleiben stumm
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Key-Substrat-Matching (`session`, `jwt`) ist bewusst fail-closed und kann harmlose Keys (z. B. `jwtHeader`) mitredacten; kein Leak-Risiko, nur Konsistenz.

---

### P1.06 — F-26/F-48 Evidence-Dateigrenzen

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** Import/Accept waren nur per Dateigröße (8 MiB) begrenzt — JSON-Tiefe und Anzahl der Hypothesen waren unbegrenzt (tiefe Struktur + `JSON.stringify` auf Exportseite → RangeError/TypeError statt typed error, Zyklen → ungetypter TypeError); `.qwen-dap.sarif.json` war im Import nicht explizit abgedeckt; die Windows-`O_NOFOLLOW`-Lücke war nur implizit kodiert.
- **Fix:**
  - Neues `assertBoundedJsonDepth` (iterativer DFS mit Pfad-Set): max. 128 Nesting-Ebenen, Zyklen → typed `DapError`; gilt für Export (`assertBounded` vor `JSON.stringify`) und Import (nach `JSON.parse`).
  - Import-Limit `MAX_EVIDENCE_HYPOTHESES = 100` mit typed error; bestehende 8-MiB-Grenze, Cap+1-Lesen und `fstat`-Ino/Dev-Identitätsprüfung bleiben.
  - F-26 explizit dokumentiert: Code-Kommentar in `importEvidenceBundle` (Windows ohne `O_NOFOLLOW`; `fstat`-Identität als Mitigation; Junctions/Reparse-Points über `lstat`-Prüfung; symlinkte Elternverzeichnisse bewusst traversabel) + Absatz im Security-Abschnitt von `docs/README.md`.
  - Bestehende Leftover-Absicherung verifiziert: Temp-Datei (`wx` + Zufallsname) wird nach `link`/`rename` in `finally` entfernt; Tests beweisen „keine Teil-Dateien nach Fehlern“.
- **Betroffene Dateien:** `src/evidence-bundle.ts` (+ generierte Spiegel), `test/evidence-import.test.mjs` (+4 Tests), `docs/README.md`
- **Commit:** `13b10ea` `fix(evidence): bound JSON depth and hypothesis count, document Windows identity limits`
- **Testkommando/Ergebnis:** `node --test test/evidence-import.test.mjs` → 5/5 pass (vorher 2 rot); `npm run check` → **263 Tests, 257 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** `.qwen-dap.sarif.json`-Roundtrip, Symbolic-Link-Import/-Export-Ziel abgelehnt, Junction-Pfad nutzbar, Depth-Limit (Import+Export, 200 Ebenen rot/100 grün), 101 vs. 100 Hypothesen, Zyklus-Typed-Error, keine `.tmp`-/Teil-Dateien nach Erfolg und Fehlschlag, fehlendes Verzeichnis/fehlende Datei als typed errors — alle Tests ausschließlich im temp-Verzeichnis
- **Exit-Code:** 0
- **Plattform:** win32 (Developer-Mode: File-Symlinks und Junctions beide ohne Adminrechte erzwingbar)
- **Offene Risiken:** Windows bleibt ohne atomares `O_NOFOLLOW`; die `fstat`-Identitätsprüfung ist die dokumentierte Mitigation (SymLink zum selben Datei-Objekt ist harmlos). Depth-/Anzahl-Limits sind bewusst eng gewählt (128/100) — größere Bundle müssen gesplittet werden.

---

### P1.07 — F-31 HOL Guard

- **Status:** abgeschlossen (2026-12-08)
- **Befund bestätigt:** `sanitizeValue` warf im generischen Array-Zweig den `keyHint` weg, und die Sensitiv-Prüfung war Exakt-Matching — plurale/abgeleitete Credential-Keys (`passwords`, `tokens`, `apiKeys`, `credentials`) leakten ihre Arrays komplett (`{passwords:['secret-a']}` → Klartext im Guard-Receipt). Zusätzlich erzeugte dasselbe Secret zwei verschiedene HMAC-Digests (CLI-Fläche `--token` hashete den Rohstring, strukturierte Fläche `canonicalJson(value)`) — keine Gleichwertigkeit über Oberflächen, Hash pro Wert doppelt berechnet.
- **Fix:**
  - `isSensitiveArgumentKey`: Substring-Matching über `SENSITIVE_ARGUMENT_KEYS` (fail-closed, analog zur Logger-Redaction) — `passwords`/`tokens`/`apiKeys`/`credentials` treffen jetzt zu.
  - Array-Zweig reicht `keyHint` an die Elemente durch; Array-Elemente erben so den Key-Kontext.
  - `privacyDigest` memoisiert HMAC-Digests (Cache-Limit 4096, dann Clear); `redactedArgText` nutzt dasselbe `canonicalJson`-Material wie `redactedValue` — ein Secret ergibt jetzt über beide Oberflächen einen identischen Digest, Doppelhashes entfallen.
  - Python-Bridge unverändert: Timeout (SIGKILL + `DapError`), malformed JSON/Decision und Nicht-Null-Exit waren bereits fail-closed (durch bestehende Regressionstests belegt).
- **Betroffene Dateien:** `src/dap/hol-guard-policy.ts` (+ generierte Spiegel), `test/hol-guard-security-regression.test.mjs` (+2 Tests)
- **Commit:** `9b00985` `fix(dap): inherit key context in HOL Guard array sanitization and unify redaction digests`
- **Testkommando/Ergebnis:** `node --test test/hol-guard-security-regression.test.mjs` → 27/27 pass (vorher 2 rot); `npm run check` → **265 Tests, 259 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** plurale Credential-Keys in Arrays (flach + verschachtelt), CLI-/Struktur-Digest-Gleichheit, bestehende Redaction-/Äquivalenz-/Zyklus-/Fail-Closed-Tests unverändert grün
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Substring-Matching redet bewusst zu viel (z. B. `tokenizer`) — rein privatsicher, keine Allow-Wirkung; vorher gültige Guard-Approvals mit alten Digesten müssen einmalig erneuert werden (fail-closed-Richtung, keine neue Allow-Entscheidung).

---

### P1.08 — F-36/42/43/44/46 sicherheitsnahe Vertragsfälle

- **Status:** abgeschlossen (2026-12-08)
- **Befunde (alle zuerst als rote Tests nachgestellt):**
  - **F-36 (SUSPECTED, bestätigt):** `quoteLldbPath` in `src/adapters/codelldb-dump.ts` escapte nur `"` und `\`, nicht `$` — ein Pfad wie `crash$dollar.dmp` wurde als `crash$dollar.dmp` an LLDB übergeben, wo `$dollar` als Variablen-Substitution expandiert werden konnte (Testzeile: roter Befund `target create -c "...crash$dollar.dmp"` ohne Escape).
  - **F-42 (CONFIRMED):** `debug_open_dump` war als `READ_ONLY_LOCAL_TOOL_ANNOTATIONS` annotiert, ersetzt aber via `session.start()` still den shared Session-State (inkl. laufender Live-Session).
  - **F-43 (CONFIRMED):** `childSessionId` in `src/tools/child-debug.ts` hatte nur `.min(1).max(64)`, ohne die Registry-Regex — `'bad id'`, `'.lead'` etc. passeten die Schema-Grenze und scheiterten erst bei `registry.create()` (nach der Tool-Registrierung, aber vor dem Prozess-Start).
  - **F-44 (SUSPECTED, bestätigt):** `debug_compare_runs` nutzte `Promise.all` ohne Abort — schlägt der eine Snapshot-Branch fehl, lief der andere Branch ohne explizten Abbruch weiter (Rote-Test: `baselineCancelled === false`).
  - **F-46 (SUSPECTED, bestätigt):** `debug_attach_gdb_remote` akzeptierte leere Eingaben `{}` auf Schema-Ebene; der Fehler kam erst zur Laufzeit aus `resolveGdbDapRemoteEndpoint`.
- **Fixes:**
  - `quoteLldbPath` escaped jetzt auch `$` als `\$` (LLDB-Substitution bleibt literal); Reihenfolge: `\`→`/`, dann `"`→`\"`, dann `$`→`\$`.
  - `debug_open_dump`: Annotation auf `SESSION_MUTATING_LOCAL_TOOL_ANNOTATIONS` (konsistent mit `debug_dump_batch`; startet/resetet die Shared-Session, führt den Target nie aus). Vor `session.start()` wird der Vor-Zustand per `session.snapshot()` erfasst; wenn vorher eine Session lief/initialisiert/postmortem war, meldet das Ergebnis `replacedSession` (adapterId, adapterRunning, initialized, wasPostmortem, Note) statt still zu ersetzen. `debugOpenDumpOutputSchema` deklariert `replacedSession` explizit.
  - `SESSION_ID_PATTERN` aus `session-registry.ts` exportiert und als Single Source of Truth in `child-debug.ts` (`.regex(SESSION_ID_PATTERN)` ergänzt), `session-routing.ts`, `register-session-tools.ts` und `register-differential-tools.ts` wiring — die vier duplicierten Regex-Literale sind vereinheitlicht (kein Verhaltenswechsel, nur Drift-Vermeidung).
  - `debug_compare_runs`: jeder Snapshot-Branch ruft bei Fehler `operation.abort(...)` mit Branch-Rolle + Fehlermessage auf; der Pending-Branch wird über das Operation-Context-Signal sauber cancelt (DAP-Requests respektieren das Signal bereits), Original-Fehler propagiert.
  - `debug_attach_gdb_remote`: `superRefine` erzwingt auf Schema-Ebene genau eine Endpoint-Form (`target` ODER `host`+`port`); Runtime-Resolver bleibt als Defense-in-depth bestehen (inkl. „nicht beide Formen").
- **Betroffene Dateien:** `src/adapters/codelldb-dump.ts`, `src/dap/session-registry.ts`, `src/tools/register-dump-tools.ts`, `src/tools/child-debug.ts`, `src/tools/session-routing.ts`, `src/tools/register-session-tools.ts`, `src/tools/register-differential-tools.ts`, `src/tools/register-gdb-dap-tools.ts`, `src/tools/agent-output.ts` (+ generierte Spiegel in `src/*.js`/`dist/*.js`), `test/adapter-config-regression.test.mjs`, `test/tool-lifecycle-regression.test.mjs`, neu: `test/child-debug-regression.test.mjs`, `test/differential-tools-regression.test.mjs`, `test/gdb-dap-tools-regression.test.mjs`
- **Commit:** `34b55cd` `fix(tools): harden P1.08 contract cases - LLDB dollar escaping, dump session replacement report, shared session ID regex, differential abort, remote endpoint schema`
- **Testkommando/Ergebnis:** rote Phase 8/27 fails (alle fünf Findings belegt); gezielte Suite danach 27/27 pass; `npm run check` → **274 Tests, 268 pass, 0 fail, 6 skip**, Exit 0
- **Testabdeckung:** `$`-Escaping mit realtem Datei-Path (Filename enthält `$`), Annotation-DeepEqual + replacedSession (aktiv vs. idle), Schema- vs. Registry-Pattern-Parität für childSessionId (gültig/ungültig je Schema+Registry), Differential-Abort (Pending-Branch cancelt, Active-Requests auf 0) + Happy-Path-Diff, Remote-Endpoint-Schema (leer/host-only/port-only/beide Formen/valide Formen) + Handler-Fail-Closed
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** LLDB-`\$`-Escape ist an der Command-Interpreter-Doku orientiert, nicht gegen einen echten LLDB-Adapter reproduced (kein CodeLLDB auf dieser Maschine); die `replacedSession`-Meldung ersetzt die vorherige Session immer noch (nur nicht mehr still) — ein expliziter Reset-Konflikt könnte später als eigene Aufgabe folgen.

---

### P1.09 — Policy-Matrix vollständig

- **Status:** abgeschlossen (2026-12-08)
- **Befund (Lücken in der Abdeckung, keine Code-Fehler):** Der vollständige Sicherheits-Stack hatte keine durchgängigen Tests — geprüft wurden `src/security-profile.ts`, `src/toolset.ts`, `src/dap/request-policy.ts`, `src/dap/guarded-session.ts`, `src/tools/tool-annotations.ts`, `src/tools/child-debug.ts`, `src/adapters/gdb-dap.ts` (Remote-Allowlist) und `src/dap/connection.ts` (Reverse-Requests):
  - Keine Testaussage, dass `filterToolRegistrar` exakt die erlaubten Tool-Namen exposuret und die Mitgliedschaft monoton wächst (agent ⊂ forensics ⊂ full).
  - Keine Prüfung, dass `annotateToolRegistrar` Verhaltens-Annotations setzt und explizite Annotations Vorrang behalten (Annotations sind Hints, keine Autorisierung).
  - Keine Prüfung der fail-closed Child-Opt-in-Tokens (`QWEN_DAP_MCP_CHILD_DEBUG`).
  - Keine Prüfung, dass die Remote-Allowlist exakte Hosts matcht und niemals Suffixe (Suffix-Angriffe wie `evil-debug.internal`, `sub.debug.internal`, `debug.internal.evil`).
  - Keine Aussage, dass denied inspect-only-Actions den Adapter nicht erreichen, während Inspection-Kommandos weiterhin durchgehen.
  - Keine Prüfung der Profil-Defaults/Override-Unabhängigkeit und des Fail-Safe-Verhaltens bei ungültigen Env-Werten.
- **Fix:** neu `test/policy-matrix.test.mjs` mit 9 Tests; **keine Quelländerungen nötig** — alle Verhaltensweisen waren bereits korrekt implementiert und wurden jetzt belegt:
  1. Profile mappen auf Toolset-/DAP-Policy-Defaults; explizite Overrides bleiben unabhängig (Snapshot `profile=inspect` + `toolset=full` + `dapPolicy=standard`).
  2. Env-Resolution fail-safe: ungültiges Toolset → Agent-Fallback mit Warnung; ungültiges Profil → Wurf; Profil-Defaults steuern Toolset/Policy (inspect→agent/inspect-only, advanced→forensics/standard).
  3. Monotone Toolset-Mitgliedschaft: agent ⊂ forensics ⊂ full; `debug_set_breakpoints`/`debug_evaluate` nur in full.
  4. `filterToolRegistrar` exposuret exakt die erlaubten Namen (agent ohne symbol_doctor/adopt_child/set_breakpoints; forensics mit symbol_doctor/adopt_child, ohne set_breakpoints; full vollständig).
  5. `annotateToolRegistrar`: Defaults pro Verhalten (`debug_disconnect` destructive, `debug_compare_runs` readOnly, `debug_launch` nicht readOnly), explizite Annotations gewinnen, unbekannte Tools bleiben unanotiert.
  6. Child-Adoption fail-closed: `0/false/no/off/''/maybe` → „Child adoption is disabled"; `1/true/YES/' on '` erreichen die Capture-Prüfung (Whitespaces getrimmt, Groß-/Kleinschreibung egal).
  7. `startDebugging`-Reverse-Request wird erfasst und mit `success:false` („not supported") fail-closed abgewiesen.
  8. Remote-Allowlist: exakter Match nur — `debug.internal` ok, `evil-debug.internal`/`sub.debug.internal`/`debug.internal.evil` abgelehnt; Loopback bleibt ohne Env erlaubt.
  9. Denied inspect-only-Actions erreichen den Fake-Adapter nie (`launch`, `evaluate`, `writeMemory`, `continue`, `setBreakpoints`, `setDataBreakpoints`, `stepBack` alle „blocked by policy", Pending-Queue leer), während `threads` als Inspection-Kommando weiterhin durchgeht.
- **Testseitige Korrekturen während der Umsetzung:** (a) Tool-Namen-Liste per `Set` dedupliziert — AGENT ∪ FORENSICS enthielt Dubletten, die im Map-Test sonst die Größe verfälscht hätten (`34 !== 52`); (b. policy-denied Commands werden direkt über `session.connection.sendRequest(...)` geprüft, weil `session.evaluate()` vor der Transport-Policy bereits via `assertConfigured` wirft („debuggee has not been launched or attached yet")).
- **Betroffene Dateien:** neu `test/policy-matrix.test.mjs` (206 Zeilen); Quellcode unverändert
- **Commit:** `0b65c46` `test(policy): add P1.09 policy matrix coverage for profiles, toolsets, child opt-in, allowlist and inspect-only policy`
- **Testkommando/Ergebnis:** `node --test test/policy-matrix.test.mjs` → **9/9 pass**; `npm run check` → **283 Tests, 277 pass, 0 fail, 6 skip**, Exit 0
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** MCP-Annotations bleiben bewusst nur Hints (keine Autorisierungs-Ebene) — durch Test 5 explizit abgesichert; der externe HOL-Guard-Evaluator (Python-Bridge) ist nicht Teil dieser Matrix, sondern durch `hol-guard-security-regression.test.mjs` abgedeckt.

---

### P1.10 — DAP-Transport und Abbruch

- **Status:** abgeschlossen (2026-12-08)
- **Befund (bestätigt):** `src/dap/connection.ts` registrierte in `start()` Fehler-Handler für `stdin` (`error`), den Kindprozess (`error`/`exit`) und `stderr` — aber **keinen `error`-Handler für `stdout`**. Ein Pipe-Fehler auf stdout (z. B. ECONNRESET/EPIPE) wurde zum unbehandelten Stream-`error`-Event und hätte den MCP-Server gecrasht (roter Test: `emit('error')` warf „Unhandled 'error' event"). Zusätzlich ergab die Pipe-Semantik-Probe: ein Kind-seitiges `stdin.destroy()` führt unter Windows zu **keinem** EPIPE beim Parent-Write — Writes werden still verworfen, bis der Prozess exitet (`STDIN-CLOSE` feuert erst nach `EXIT`).
- **Fixes:**
  - `connection.ts`: `child.stdout.on('error', …)` ergänzt — `failProtocol(...)` retired den Transport (Puffer leer, Generation++, alle Pending abgewiesen, `adapterError`/`protocolError`, Kind beendet).
  - `connection.ts`: `child.stdin.on('close', …)` ergänzt — ein unerwartet geschlossener stdin-Pipe bei lebendem Adapter wird einmalig als `adapterError` surface (`rejectAll` + Emit), statt dass jeder weitere Request einzeln in ein Timeout läuft; bei normalem Exit feuert `close` erst nach dem `exit`-Handler und wird über `isCurrentChild()` ignoriert.
- **Neue Suite:** `test/transport-abort-regression.test.mjs` (16 Tests) deckt die DoD-Punkte ab:
  - **Genau ein Abschluss pro Request:** Dubletten-Response (erste settled, zweite → `orphanResponse`), späte Response retireder Generation (verworfen, Original-Promise bleibt unsettled — in echten Flows settle't `rejectAll` bei jedem Generation-Bump), Backpressure (`writableNeedDrain` → exakt eine Reject, kein Write), 16-MiB-Outgoing-Limit, Abort während Pending (`cancelled by <label>`, genau ein Settlement), Pre-Abort (kein Write).
  - **Frames:** UTF-8-Byte-Länge statt UTF-16-Zähler (Char-Zähler-Header → fail-closed), unterminierter Header > 64 KiB → fail-closed; Fragmentierung/Coalescing bereits durch `dap-fuzz.test.mjs` belegt. Der Zweig „maximum buffered payload size" ist für einzelne gültige Frames erreichbarkeitsanalytisch tot (payloadEnd ≤ headerEnd+4+16 MiB completes immer vor der Overflow-Prüfung) — defensive Code, nicht getestet.
  - **Kein unhandledRejection:** globaler `unhandledRejection`-Sammler über die ganze Suite, am Ende leer.
  - **Begrenzte Queues:** Event-Historie cap 200 (alle 250 Events live emittiert, älteste 50 verworfen), Reverse-Request-Historie cap 50, stdout-Puffer via Header-/Payload-Limits.
  - **Prozess-Exit:** natürlicher Exit (Code 3 → Reject `/exit code 3/`), `kill()` (Reject, `adapterExit` genau einmal, `isRunning` false, Folge-Request `/not running/`), Kind mit zerstörtem stdin (Exit-Event räumt auf, kein Hang).
  - **Pipe-Fehler:** stdout-`error` (direct emit auf echtem Kind) und stdin-`error` (direct emit) — jeweils genau ein `adapterError`, alle Pending abgewiesen.
  - **Gleichzeitige Sessions:** zwei unabhängige `DapConnection`s mit je echtem Fake-Adapter-Kind, gekreuzte parallele Requests (`threads`/`stackTrace`) ohne Cross-Talk, saubere `stop()`-Cleanup.
- **Betroffene Dateien:** `src/dap/connection.ts` (+ generierte Spiegel `src/dap/connection.js`, `dist/dap/connection.js`), neu `test/transport-abort-regression.test.mjs`
- **Commit:** `0ae5c7f` `fix(dap): retire the transport on stdout pipe errors and surface unexpected stdin closes`
- **Testkommando/Ergebnis:** rote Phase 7/15 fails (stdout-Handler fehlt + testseitige Korrekturen); gezielte Suite danach **16/16 pass** (zwei Läufe, stabil); `npm run check` → **299 Tests, 293 pass, 0 fail, 6 skip**, Exit 0
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Windows pipe-Semantik — Kind-seitig zerstörter stdin wirft keinen Parent-Fehler (still verworfene Writes); der neue stdin-`close`-Handler greift dort erst beim Prozess-Ende, d.h. hängende Requests brauchen ihr Timeout (dokumentiert durch Test „destroys its stdin never hangs"). stdout-`failProtocol` tötet den Adapter bei Pipe-Fehler (bewusst: Transport ist nach stdout-Bruch funktionsunfähig).

---

### P1.11 — F-23/F-32/F-34 Ressourcen-/Timeout-Verträge

- **Status:** abgeschlossen (2026-12-08)
- **Befund (bestätigt):**
  - **F-23:** `server.close` umhüllte `sessions.closeAll(false)`, las die `Promise.allSettled`-Ergebnisse aber nie — ein fehlschlagender Session-Teardown wurde still verschluckt; der MCP-Host sah „clean exit" trotz unvollständigtem Teardown.
  - **F-32:** `DapSession.start` wies `options.requestTimeoutMs ?? 15_000` ohne Bound-Validierung zu. Alle Tool-Schemas validieren `1000..120000`, direkte API-Aufrufer konnten die Shared-Kontrakt-Grenze jedoch umgehen (`0`, negativ, `NaN`, `1.5`, extrem groß).
  - **F-34:** `rr.ts probeVersion` bildete den Reason-Fallback mit `??` — ein leerer stderr-String (`''`) ist nicht nullish und erzeugte so eine nachgestellte leere Reason („…: "); `maxBuffer` war 64 KiB (gdb-dap-Version-Probe: 128 KiB); `rr-replay.ts stop()` wartete nach SIGKILL nur ein festes `delay(50)` statt auf das tatsächliche Prozess-Exit-Event.
- **Fixes:**
  - `session-registry.ts`: neuer Typ `DapSessionCloseAllResult` (`{sessionId, ok:true} | {sessionId, ok:false, error}`); `closeAll` gibt pro Session ein strukturiertes Ergebnis zurück — failed Sessions bleiben im Registry sichtbar statt still verworfen zu werden.
  - `server.ts`: `createServer({registryOptions})` als Test-Injektionspunkt; `server.close` loggt pro fehlgeschlagenem Teardown ein `logger.warn` (Session-ID + Fehlermeldung) vor `closeServer()`. Hinweis: der Logger redigiert Felder mit „session" im Key — der Test matcht deshalb auf den Error-Text.
  - `session.ts`: `assertSafeIntegerInRange('requestTimeoutMs', …, 1_000, 120_000)` vor `reset()`/Spawn (keine Side-Effekte bei ungültigem Wert); Konstanten `REQUEST_TIMEOUT_MS_MIN/MAX` spiegeln den Shared-Tool-Schema-Kontrakt.
  - `rr.ts`: Reason-Fallback als `||`-Kette (error message → stderr → `signal <s>`/`exit <n>`); Probe-`maxBuffer` auf 128 KiB vereinheitlicht (Konvention: Locator 64 KiB, Version-Probe 128 KiB, Recording 512 KiB).
  - `rr-replay.ts`: neues `waitForExit(child, timeoutMs)` (event-getrieben, identisches Muster zu `connection.ts waitForChildExit`); `stop()` = SIGTERM → 1,5 s Grace (`SIGTERM_GRACE_MS`) → SIGKILL → 2 s Grace (`SIGKILL_GRACE_MS`), Resolution erst beim echten Exit-Event — keine Orphans mehr nach `stop()`.
  - `index.ts`: `serveStdio(() => createServer(), …)` — `McpServerFactory` erwartet einen `(ctx)`-Parameter; das Weak-Type-Objekt `CreateServerOptions` machte die direkte Zuweisung nicht zuordenbar (TS2345 im Build).
- **Tests:**
  - Neu `test/resource-timeout-contract-regression.test.mjs` (4 Tests): (1) `closeAll` liefert per-Session-Ergebnisse, failed Session bleibt registriert; (2) `server.close` loggt Warnung bei fehlgeschlagenem Teardown (rot: Warnung fehlte); (3) `requestTimeoutMs` 999/120001/0/−5/NaN/1.5/Infinity werden als `DapError` abgewiesen, **vor** dem Adapter-Spawn (rot: alt akzeptierte alles); (4) Grenzwerte 1000/120000 akzeptiert + Default 15000 (grüner Guard).
  - `test/rr-subprocess-regression.test.mjs` +3 Linux-only-Tests: leerer stderr + exit 1 → `/exit 1$/` (rot gegen alte `??`-Kette); stderr-Text → `/probe failure/`; ~100-KiB-Versionzeile > altes 64-KiB-Cap akzeptiert (rot: `maxBuffer exceeded`); `stop()` mit SIGTERM-ignorierendem Fixture → nach Resolution `ESRCH` für die PID + SIGTERM-Grace ≥ 1400 ms eingehalten.
- **Betroffene Dateien:** `src/server.ts`, `src/index.ts`, `src/dap/session.ts`, `src/dap/session-registry.ts`, `src/adapters/rr.ts`, `src/adapters/rr-replay.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), neu `test/resource-timeout-contract-regression.test.mjs`, `test/rr-subprocess-regression.test.mjs`
- **Commit:** `358f8e9` `fix(dap): surface teardown failures, validate requestTimeoutMs and bound rr replay stop`
- **Testkommando/Ergebnis:** rote Phase 3/4 der neuen Suite fails (F-23 ×2, F-32 ×1; Grenzwert-Guard grün); nach Fix `node --test test/resource-timeout-contract-regression.test.mjs` → **4/4 pass**; `npm run check` → **306 Tests, 297 pass, 0 fail, 9 skip**, Exit 0
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Die 3 neuen rr/rr-replay-Tests sind Linux-only (auf win32 skip; WSL Ubuntu-24.04/kali-linux lokal defekt — fehlende `ext4.vhdx`) → Verifikation läuft über CI (Ubuntu); die Reason-Fallback-Expression wurde separat auf win32 sanity-checked (`exit 1` / `boom`). Der `stop()`-Contract-Test würde auch mit altem Code unter leichter Last bestehen (`delay(50)` reicht meist) — der Fix macht die Exit-Garantie deterministisch. Absolute Deadline-Propagation war bereits durch P1.09 (`remainingMs`-Clamping in `sendRequest`/`waitForEvent`/`sendStateChangingRequest`) abgedeckt; P1.11 ergänzt die fehlenden Ressourcen-/Timeout-Verträge.

---

### P1.12 — Deep-Security-Review

- **Status:** abgeschlossen (2026-12-08)
- **Prüfumfang (alle DoD-Punkte abgedeckt):**
  - **Abhängigkeiten/Lockfile:** `npm audit` → **0 Vulnerabilities** (alle Levels); kein `audit fix --force` nötig, Lockfile unverändert. Installed: zod 4.6.7 (v4 ✓), `@modelcontextprotocol/server` 2.4.0, `@vscode/debugprotocol` 1.68.0, TypeScript ^7.0.2, `@types/node` ^26.6.6; engines `node >= 20`.
  - **Adapter-Spawn:** Alle Spawn-Stellen (`connection.ts`, `rr-replay.ts`, `hol-guard-policy.ts`, `rr.ts` spawnSync, `symbol-doctor.ts` spawnSync) nutzen `shell: false` + Argv-Arrays (kein String-Interpolations-Pfad), `windowsHide: true`, bounded timeouts/`maxBuffer` (Locator 64 KiB, Version-Probe 128 KiB, Recording/Tool-Probe 512 KiB), stdout/stderr-`error`-Handler gegen Pipe-Brüche.
  - **Pfad-/Command-Grenzen:** `local-path.ts` validiert via `resolve()` + `statSync` (File/Directory-Check, Fail-closed); `resolveAdapterExecutable` prüft Existenz/X_OK + PATHEXT-Auflösung unter Windows; Evidence-Export erzwinget dedizierte `.qwen-dap.*`-Suffixe (kein Generalzweck-File-Writer), lehnt Symlinks ab, schreibt atomar (temp + `wx` + `linkSync`/`renameSync`, mode 0600), 8-MiB- und Tiefen-Caps; Evidence-Import mit `O_NOFOLLOW` + ino/dev-Identitätsprüfung (F-26-Doku).
  - **Symbol-Resolver:** `symbol-doctor`-Probes spawnen mit Timeout 8 s + 512-KiB-Cap, `where.exe`/`which`-Locator mit 4 s/64 KiB; `configuredSymbolResolvers` cappt auf 20 Server, kein automatischer Network-Fetch (`networkFetchPerformed: false`), explizite Candidates zur Review.
  - **Evidence/Logging:** Logger redigiert sensible Keys (`password/token/secret/apikey/cookie/session/jwt/...` — kompakt-inklusive-Match) und Textmuster (Bearer, JWT, URL-Credentials, `key=value`); zirkulative Referenzen → `[Circular]`; Error-Stacks redigiert.
  - **Remote-Allowlist:** `remote-endpoint.ts` — exakte Match-Semantik (kein Suffix-Matching), Loopback default, Hostnamen-/IPv6-Validierung (Labels ≤ 63, keine führenden/abschließenden `-`/`.`, keine Whitespace/Control-Zeichen), Port 1..65535, eckige Klammern für IPv6 nur im Target-Parser.
  - **HOL Guard:** Python-Auflösung über `resolveAdapterExecutable` (Executable-File-Check), Bridge-Pfad via `statSync().isFile()` + realpath, SHA-256-Identitäts-Hash vor/nach Bridge-Lauf (Drift-Erkennung), bounded Bridge-Output (`MAX_OUTPUT_BYTES` + SIGKILL), Timeout-Bound, env-Whitelist (`HOL_GUARD_*`, Bridge-Keys; PYTHONPATH/PYTHONHOME verworfen).
  - **CI-Secrets:** Nur `secrets.ANTHROPIC_API_KEY`/`secrets.OPENAI_API_KEY` im manuellen `authenticated-client-e2e.yml`; Release via OIDC Trusted Publishing (`id-token: write`) + `github.token`; keine Inline-`${{ }}`-Interpolation in `run:`-Blöcken (nur `env:`-Blöcke) → kein Script-Injection-Pfad; keine hartcodierten Secrets.
  - **Fixtures:** Alle neuen/expandierten Tests nutzen nur kontrollierte Fixtures (`fake-dap-adapter.mjs`, Mock-Server/Session); keine echten Debugger-Prozesse.
- **Befund SEC-1 (CONFIRMED, Medium — DoS/Memory über unbounded MCP-Input):** Mehrere Tool-Input-Schemas hatten unbegrenzte `z.array`-Felder, während `runtime-v2.ts` argv bereits auf `.max(128)` cappt — ein fehlgeleiteter/großer Client-Payload konnte ohne Limit in Adapter/DAP-Speicher wachsen. Betroffen: argv-Arrays (`args`/`adapterArgs`) in `debug_launch_codelldb`, `debug_start`, `debug_launch_lldb_dap`, `debug_launch_gdb`, `debug_this_hang`, `debug_this_crash`; Breakpoint-Gruppen-Arrays (12 Stellen); `lines`-Arrays in 5 breakpointGroupSchema-Kopien; Source/Function/Data-Breakpoint-Arrays; Instruction-Breakpoint-Array; `filters`/`filterOptions`.
- **Fix SEC-1:** Bounds gemäß etablierter Konvention — argv-Arrays `.max(128)` (Precedent `runtime-v2.ts`), Breakpoint-Gruppen `.max(128)`, Source/Function/Data-Breakpoints `.max(128)`, Instruction-Breakpoints `.max(1024)` (eine Funktion kann > 128 Instruktionen haben), `lines` pro Gruppe `.max(4096)`, `filters`/`filterOptions` `.max(128)`. 6 `.ts`-Module + generierte Spiegel; bestehende `.describe`-Texte erhalten.
- **Tests:** Neu `test/schema-boundary-regression.test.mjs` (4 Tests): (1) argv 128 ok / 129 abgewiesen in allen 6 Tools; (2) 128 Gruppen ok / 129 abgewiesen in allen 12 Gruppen-Arrays; (3) 4096 Lines ok / 4097 abgewiesen (debug_launch, debug_run_to_stop, debug_this_crash); (4) Source/Function/Data 128 ok / 129 abgewiesen, Instruction 1024 ok / 1025 abgewiesen, filters/filterOptions 128 ok / 129 abgewiesen. Rote Phase verifiziert (4/4 fail: „129 entries accepted"), grüne Phase 4/4 pass.
- **Weitere Befunde (kein Fix nötig, dokumentiert):**
  - *Info:* `symbol-doctor.commandOnPath` gibt die erste `where.exe`/`which`-Zeile ohne `isFile`-Check zurück (rr.ts prüft `isFile`); Windows `where.exe` liefert nur Dateien, ein Non-Executable schlägt beim Spawn mit sauberem Fehler fehl — Low/Info.
  - *Info:* `configuration`/`env` als `z.record` ohne Key-Cap; DAP-Launch-Konfigurationen sind flach, env ist ohnehin durch das OS begrenzt — kein Handlungsbedarf.
- **Betroffene Dateien:** `src/tools/register-debug-tools.ts`, `src/tools/register-lldb-dap-tools.ts`, `src/tools/register-gdb-dap-tools.ts`, `src/tools/run-to-stop.ts`, `src/tools/hang-diagnostics.ts`, `src/tools/agent-diagnostics.ts` (+ Spiegel `src/*.js`, `dist/*.js`), neu `test/schema-boundary-regression.test.mjs`
- **Commit:** `94cfc27` `fix(tools): bound every MCP tool input array at the JSON schema boundary`
- **Testkommando/Ergebnis:** `node --test test/schema-boundary-regression.test.mjs` → rot 4/4 fail, nach Fix **4/4 pass**; `npm run check` → **310 Tests, 301 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; `npm audit` 0 Vulnerabilities
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Keine kritischen/hohen Befunde offen (DoD erfüllt). Die Schema-Bounds sind absichtlich generous (128/1024/4096) — ein Agent, der mehr als 1024 Instruction-Breakpoints in einem Aufruf will, muss mehrere Calls senden (dokumentiert durch die Tests). `lines`-Cap 4096 pro Gruppe; Gruppen selbst auf 128 cappt → Worst-Case-Input ~524k Zeilennummern, immer noch bounded.

---

## P2 — Audit vollständig schließen und Debugger-Robustheit

### P2.01 — F-17/F-33/F-35 Adapter-Erkennung

- **Status:** abgeschlossen (2026-12-08)
- **Befund (alle drei Audit-IDs CONFIRMED, vor dem Fix reproduziert):**
  - **F-35 (`src/adapters/gdb-dap.ts`):** Der Versions-Regex erfasste „minor“ am ersten Dot-Segment (Patch-Segmente wie das trailing `.0` von `14.1.0` wurden implizit verworfen, aber nie dokumentiert). Beim Abarbeiten zusätzlich ein echter Edge-Case jenseits des Audits entdeckt: bei Package-Name-Präfixen wie `gdb-14.1-3.fc40 (GNU gdb) 13.2` wählte der alte Regex/der Fallback fälschlich **14.1** (Präfix) statt der kanonischen Banner-Version **13.2** — der rote Test wies `major=14` nach, erwartet 13.
  - **F-33 (`src/adapters/lldb-dap.ts:117`, `src/adapters/codelldb.ts:141`):** Not-Found-Fälle warfen ein Plain `Error` statt `DapError` — inkonsistente Fehlerklassifikation/Ursachenkette gegenüber allen anderen Adapter-Discovery-Fehlern (GDB/rr warfen bereits `DapError`).
  - **F-17 (`src/diagnostics/symbol-doctor.ts:26-31`):** `resolveSymbolInspectionTool` warf sofort, wenn der konfigurierte Env-Var-Pfad (`QWEN_DAP_MCP_LLVM_READOBJ`/`QWEN_DAP_MCP_LLVM_PDBUTIL`) nicht existierte — ein Tippfehler im Pfad ließ *jeden* Symbol-Inspect-Aufruf (`inspectBinaryIdentity`, `inspectPdbIdentity`) scheitern, statt auf Autodetection zurückzufallen.
- **Fix:**
  - **F-35:** Regex um optionales `\)?` erweitert, damit die kanonische Banner-Version nach einem Package-Präfix wieder matcht (`gdb-14.1-3.fc40 (GNU gdb) 13.2` → 13.2); Kommentar dokumentiert die Minor-Semantik (erstes Dot-Segment, Patch-Segmente ignoriert). `assertGdbDapVersionSupported` aus `probeGdbVersion` als exportierte Pure-Funktion extrahiert (Cross-Platform-Testbarkeit ohne Subprocess).
  - **F-33:** Beide Not-Found-Throws auf `DapError` umgestellt (Import war bereits vorhanden).
  - **F-17:** `resolveExistingFile` in try/catch; bei fehlendem konfiguriertem Pfad `logger.warn` mit `tool`/`envName`/`configured`-Fields, danach Fallback auf `commandOnPath(name)` statt Throw.
- **Tests (5 neu, rote Phase 4/4 fail verifiziert, grüne Phase 5/5 pass):**
  - `test/adapter-config-regression.test.mjs`: F-35-Parser-Test (Banner-Präferenz + Minor-Semantik, inkl. `gdb-14.1-3.fc40 (GNU gdb) 13.2` → 13.2/2 und Debian-Form `GNU gdb (Debian 14.2.0.5.1-1) 14.2`); F-35-Discovery-Gate (Pure-Gate `assertGdbDapVersionSupported` plattformunabhängig + Fixture-Spawn-End-to-End); F-33-DapError-Test für lldb-dap und CodeLLDB.
  - `test/symbol-doctor-regression.test.mjs`: F-17-Fallback-Test (kaputter Pfad → kein Throw, stderr-Warn-Record mit `/falling back to autodetection/i` und `fields.configured` enthält den Pfad) + DoD-Test „Pfade mit Leerzeichen" (gültiger Pfad `fake symbol tool.exe` wird kanonisch aufgelöst, ohne Ausführung).
  - **Windows-Falle:** Die `.cmd`-Fixture konnte unter win32 nicht mit `spawnSync(..., {shell:false})` gestartet werden (EINVAL für `.cmd`/`.bat`) → Spawn-Teil des Discovery-Gates läuft nur unter Linux/macOS (Repo-Konvention wie `rr-subprocess-regression`/`symbol-probe-subprocess`), die Pure-Gate-Assertions laufen plattformunabhängig; Ubuntu-CI deckt den End-to-End-Pfad ab. Ungenutzte `fixtures/fake-gdb-version.cmd` entfernt, `fixtures/fake-gdb-version.sh` (`echo "GNU gdb $FAKE_GDB_VERSION"`) als einzige Fixture beibehalten.
- **Betroffene Dateien:** `src/adapters/gdb-dap.ts`, `src/adapters/lldb-dap.ts`, `src/adapters/codelldb.ts`, `src/diagnostics/symbol-doctor.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), `test/adapter-config-regression.test.mjs`, `test/symbol-doctor-regression.test.mjs`, neu `fixtures/fake-gdb-version.sh`, gelöscht `fixtures/fake-gdb-version.cmd`
- **Commit:** `9b80217` `fix(adapters): harden GDB version parsing, DapError not-found and symbol tool fallback`
- **Testkommando/Ergebnis:** `node --test test/symbol-doctor-regression.test.mjs` → **18/18 pass** (inkl. 2 neuer F-17-Tests); `node --test test/adapter-config-regression.test.mjs` → **19/19 pass** (inkl. 3 neuer P2.01-Tests); `npm run check` → **315 Tests, 306 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; `git diff --ignore-cr-at-eol` zeigt ausschließlich beabsichtigten Content-Drift (keine CRLF-Churn-Regression)
- **Exit-Code:** 0
- **Plattform:** win32 (Spawn-Gate-Teil Linux-only, siehe Windows-Falle)
- **Offene Risiken:** Der F-35-Fallback-Zweig (`\bgdb[^\d]*(\d+)`) greift nur noch, wenn keine kanonische Banner-Form erkannt wird — Package-Präfixe ohne Klammer-Banner (rein hypothetisch) könnten weiterhin die Präfix-Version wählen; durch den Banner-Präfix-Test abgesichert. `assertGdbDapVersionSupported` ist jetzt öffentliche API (exportiert) — Semantik stabil durch Tests verankert.

---

### P2.02 — F-20/F-25/F-27/F-28 Evidence/Doku

- **Status:** abgeschlossen (2026-12-08)
- **Befund (alle vier Audit-IDs CONFIRMED, vor dem Fix reproduziert — rote Phase 5/5 fail):**
  - **F-20 (`src/evidence-bundle.ts:118`):** SARIF `informationUri` verwies auf `SLP-DEV1/qwen-dap-mcp` (Original-Repo) statt des Maintained-Forks `spk-c/Qwen-dap-mcp` (konsistent mit `package.json` `repository`/`homepage`/`bugs`).
  - **F-25 (`src/evidence-bundle.ts` `jsonSize`):** `JSON.stringify` warf `TypeError` bei BigInt-Werten (`Do not know how to serialize a BigInt`) — z. B. Adress-/Zählerwerte aus Snapshots. Zyklische Referenzen wurden zwar vom Export-Pfad über `assertBoundedJsonDepth` typisiert abgewiesen (`/circular/`-DapError), aber `renderEvidenceMarkdown` (exportiert, direkt aufrufbar) lief in einen rohen `TypeError` bei Zyklen.
  - **F-27 (`.gitignore`):** `*.sarif` matchte nur das Suffix `.sarif`; die gültigen Export-Suffixe `.qwen-dap.sarif.json` (von `writableTarget` akzeptiert) und damit generierte SARIF-JSON-Dateien erschienen untracked im Working Tree.
  - **F-28 (Doku-Modulzahl):** Vier aktuelle Dokumentationsquellen behaupteten „51 runtime modules“ — tatsächlich erzwingen `scripts/build.mjs:37` und `scripts/check-type-coverage.mjs:20` bereits **52** (per `dir /s /b src\*.ts | find /c` verifiziert: 52). Betroffen: `README.md:317`, `docs/README.md:3`, `docs/typescript-migration.md:13`, `CONTRIBUTING.md:3`. Historische Erwähnungen (CHANGELOG „Historical development tooling updates“, `docs/bug-audit-2026-11-04.md`) blieben stehen — sie beschreiben den damaligen Stand korrekt.
- **Fix:**
  - **F-25:** Gemeinsamer Replacer-Helfer `stringifyEvidence(value, space?)` in `evidence-bundle.ts`: BigInt → dezimale String-Darstellung (konsistent zur Logger-`normalizeLogValue`-Konvention), wiederholte Referenzen → `'[Circular]'`-Marker. Alle drei Stringify-Stellen (`jsonSize`, `renderEvidenceMarkdown`, `exportEvidenceBundle`) nutzen den Helfer; die typisierte Zyklus-Abweisung im Export-Pfad (`assertBoundedJsonDepth` → DapError) bleibt unverändert vorgeschaltet — Exporte enthalten damit niemals stillschweigend `[Circular]`, nur der direkte Markdown-Renderer marksiert Zyklen kontrolliert.
  - **F-20:** `informationUri` → `https://github.com/spk-c/Qwen-dap-mcp`.
  - **F-27:** `.gitignore` erhält `*.qwen-dap.sarif.json` direkt neben `*.qwen-dap.json`/`*.qwen-dap.md`.
  - **F-28:** Vier Dokumentationsquellen auf 52 runtime modules aktualisiert; Test prüft die exakten neuen Formulierungen und die Abwesenheit von „51 runtime modules“.
- **Tests (5 neu in `test/evidence-import.test.mjs`, rote Phase 5/5 fail verifiziert, grüne Phase 10/10 pass):**
  - F-20: `buildSarif` informationUri exakt auf Fork-URL.
  - F-25: BigInt-Export (`9007199254740993n`/`2n`) → valides JSON mit String-Darstellung, Import-Roundtrip; `renderEvidenceMarkdown` mit BigInt → `"big": "5"`; direktes Markdown-Rendering mit zyklischem Objekt → `'[Circular]'` ohne Throw.
  - F-27: `.gitignore` enthält die Zeile `*.qwen-dap.sarif.json` (exakte Zeilen-Mitgliedschaft).
  - F-28: Vier Doku-Dateien enthalten ihre exakte 52er-Formulierung und kein „51 runtime modules“.
- **Betroffene Dateien:** `src/evidence-bundle.ts` (+ Spiegel `src/evidence-bundle.js`, `dist/evidence-bundle.js`), `.gitignore`, `README.md`, `docs/README.md`, `docs/typescript-migration.md`, `CONTRIBUTING.md`, `test/evidence-import.test.mjs`
- **Commit:** `62780f5` `fix(evidence): serialize BigInt/circular payloads safely and sync fork URI, ignore rules and module counts`
- **Testkommando/Ergebnis:** `node --test test/evidence-import.test.mjs` → rot 5/5 fail, nach Fix **10/10 pass**; `npm run check` → **320 Tests, 311 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs/check:package grün (README-Links unverändert)
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** `stringifyEvidence`-Replacer markiert auch geteilte (nicht zyklische) Referenzen mit `[Circular]` — konservative Kontrolle ohne Datenverlust für Evidence-Zwecke; der Export-Pfad rejectet Zyklen ohnehin vorher typisiert. `[Circular]`-Marker taucht nur beim direkten Markdown-Rendering auf. Historische Doku-Zahlen (CHANGELOG/Audit-2026-11-04) bewusst nicht angefasst.

---

### P2.03 — F-24/F-41/F-45 Tool-Annotations

- **Status:** abgeschlossen (2026-12-08)
- **Befund:**
  - **F-24 (`debug_evidence_bundle`):** Bereits nach dem Audit gefixt — das Tool trägt `LOCAL_ARTIFACT_WRITE_ANNOTATIONS` (file-lokal in `src/tools/runtime-v2.ts:35`: `readOnly:false, destructive:true, idempotent:false, openWorld:false`). Der Audit-Vorschlag („read-only-Konstante") wäre falsch, weil der Evidence-Export ein lokales Artefakt schreibt (mutierend). Die Konstante bleibt file-lokal (kein funktionaler Nutzen bei Zentarisierung); der Matrix-Test verankert die Werte jetzt explizit.
  - **F-41 (`src/tools/register-session-tools.ts`):** `debug_sessions` (gemischte Aktionen `list`/`create`/`close`) war mit `SESSION_TEARDOWN_ANNOTATIONS` annotiert, aber die Beschreibung klassifizierte die Aktionen nicht — Hosts/Agenten erhielten kein Read-Only-Signal für `list`. MCP-Annotationen sind statisch pro Tool (SDK `annotations?: ToolAnnotations`, keine Per-Call-Annotationen), daher ist eine Aktions-Klassifizierung nur über die Beschreibung oder eine Tool-Trennung möglich.
  - **F-45 (`src/tools/register-lldb-dap-tools.ts`):** `debug_start_lldb_dap`, `debug_launch_lldb_dap`, `debug_attach_lldb_dap` waren mit `DEBUG_SESSION_CONTROL_ANNOTATIONS` annotiert, während alle vergleichbaren Lifecycle-Tools (GDB start/launch/attach/remote, CodeLLDB start/launch/attach, generisch start/launch/attach) `LOCAL_TARGET_EXECUTION_ANNOTATIONS` verwenden.
- **Fix:**
  - **F-45:** Die drei lldb-dap-Lifecycle-Tools referenzieren jetzt die gemeinsame `LOCAL_TARGET_EXECUTION_ANNOTATIONS`-Konstante (identische Werte wie `DEBUG_SESSION_CONTROL` — rein semantische Referenz-Konsistenz); ungenutzter Import entfernt. `debug_attach_lldb_dap_remote` war bereits korrekt.
  - **F-41:** Die `debug_sessions`-Beschreibung klassifiziert die Aktionen jetzt explizit: `"list"` read-only + idempotent, `"create"` non-destructive Registry-Mutation, `"close"` destructive (entfernt die Session und terminiert den Debuggee bei `terminateDebuggee=true`). Die Tool-Annotation bleibt die konservative `SESSION_TEARDOWN`-Vereinigung — Roadmap-Option „konservative Annotation bei gemischten Aktionen", identisches Muster wie `debug_time_travel` (gemischte Oberfläche mit read-only-`doctor`-Action). 100 % kompatibel: kein Enum-/Schema-Bruch, keine neuen Tools, keine Toolset-Matrix-Änderung.
  - **F-24:** Keine Code-Änderung nötig (bereits gefixt); Werte jetzt durch Matrix-Test verankert.
- **Tests (7 neu in `test/tool-annotation-matrix.test.mjs`, rote Phase 4/7 fail verifiziert, grüne Phase 7/7 pass):**
  - Der Matrix-Test registriert alle **68** Tools durch die vollständige Kette `annotateToolRegistrar` → `routeSessionToolRegistrar` → `filterToolRegistrar('full')` mit Mock-Server + echter `DapSessionRegistry` (Spiegelung des Server-Wirings aus `src/server.ts`).
  - Test 1: Alle 68 Tools tragen genau die vier booleschen MCP-Hints (Vollständigkeit + Form, Handler-Funktions-Check).
  - Test 2: Komplette Annotations-Matrix — 27 Read-Only, 17 Session-Control, 19 Local-Target-Execution, 2 Session-Mutating, 2 Session-Teardown (Referenz-Gleichheit auf die gemeinsamen Konstanten) + `debug_evidence_bundle` per Wert-Gleichheit (file-lokale Konstante).
  - Test 3 (F-45, rot vor Fix): lldb-dap start/launch/attach/remote referenzieren `LOCAL_TARGET_EXECUTION_ANNOTATIONS`.
  - Test 4 (Konventions-Referenz, grün): GDB/CodeLLDB/generisch start/launch/attach bleiben `LOCAL_TARGET_EXECUTION`.
  - Test 5 (F-41, rot vor Fix): `debug_sessions` bleibt `SESSION_TEARDOWN` (konservative Vereinigung) + Beschreibung enthält `/read-only/i`, `/idempotent/i`, `/destructive/i`.
  - Test 6 (F-24, grün/Verankerung): `debug_evidence_bundle`-Annotations-Werte exakt.
  - Test 7 (Verhalten): `debug_sessions`-Handler `action:'list'` läuft read-only gegen die echte Registry (liefert die vorerstellte Default-Session, kein `isError`, `isDefault:true`).
  - **Test-Präzisierungen in der roten Phase:** (1) Die Verhalten-Assertion erwartete zunächst 0 Sessions — der Registry-Konstruktor erstellt die Default-Session vorab (1 Session, `isDefault:true`); Assertion korrigiert. (2) `debug_evidence_bundle` zuerst per Referenz-Gleichheit geprüft — die file-lokale Konstante teilt nur die Werte, nicht die Referenz; auf Wert-Gleichheit (`deepEqual`) umgestellt.
- **Betroffene Dateien:** `src/tools/register-lldb-dap-tools.ts`, `src/tools/register-session-tools.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), neu `test/tool-annotation-matrix.test.mjs`
- **Commit:** `30fc482` `fix(tools): align lldb-dap lifecycle annotations and classify mixed session actions`
- **Testkommando/Ergebnis:** `node --test test/tool-annotation-matrix.test.mjs` → rot 4/7 fail (Matrix F-45, F-45, F-41, Verhalten-Annahme), nach Source-Fixes + Test-Präzisierungen **7/7 pass**; `npm run check` → **327 Tests, 318 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs/check:package grün
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** `DEBUG_SESSION_CONTROL_ANNOTATIONS` und `LOCAL_TARGET_EXECUTION_ANNOTATIONS` haben identische Werte — die Referenz-Gleichheit im Matrix-Test erzwingt die Konventions-Treue auch künftig (ein versehentlicher Konstanten-Wechsel fällt rot auf). Die konservative `SESSION_TEARDOWN`-Annotation für `debug_sessions` markiert `list`/`create` als destructiv/non-idempotent (Hosts prompten für jeden Action-Typ) — bewusst in der sicheren Richtung gewählt und in der Beschreibung klassifiziert; eine spätere optionale Trennung (z. B. read-only-List-Twin) bliebe kompatibel möglich.

---

### P2.04 — F-30/F-47 Diagnosequalität

- **Status:** abgeschlossen (2026-12-08)
- **Befund (beide Audit-IDs CONFIRMED, durch rote Tests belegt):**
  - **F-30 (`src/dap/postmortem-normalization.ts`):** Der Exception-Spread `{ ...snapshot.exception, description }` lief bedingungslos für jeden truthy-Wert. Ein Roh-String-Exception (ältere Adapter-Formate) corruptete zu `{0:'r', 1:'a', …, description}` — ein Zeichen-Spread statt strukturierter Normalisierung; eine Number (z. B. `5`) spreadete zu einem leeren `{description}`-Objekt und verlor den Wert stillschweigend.
  - **F-47 Teil 1 (`src/diagnostics/analyze-snapshot.ts`):** `suspiciousValues` wurde mit einem einzigen Total-Cap von 16 befüllt, zuerst Locals, dann Register — ein locals-lastiger Frame (≥ 16 suspicious Locals) ließ die Register-Erkennung komplett verhungern (Rote-Test: 20 Null-Locals + 10 Null-Register → 16 Locals, **0 Register**).
  - **F-47 Teil 2 (`src/diagnostics/analyze-snapshot.ts`):** `buildHypotheses` erzeugte für Nicht-Crash-Stops (breakpoint/entry/pause/step/signal/unknown) eine **leere** Hypothesen-Liste — der Agent erhielt keine Diagnose-Hinweise, obwohl der Stop-Grund (z. B. Breakpoint-Treffer) eindeutig informationsträger war.
- **Fix:**
  - **F-30:** Exception-Spread jetzt typbewusst: Records werden wie bisher per `isRecord()`-Guard gespreadet + Hint angehängt; Roh-Strings werden zu `{ description: <Text + Hint> }` normalisiert (Originaltext bleibt erhalten, Crash-Familien-Hint wird angehängt); alle anderen Werte (`null`/`undefined`/Number/Array) bleiben unangetastet — kein `{0: …}`-Spread, kein stiller Wertverlust. Der bestehende Record-Pfad bleibt idempotent (zweiter Durchlauf unverändert).
  - **F-47 Teil 1:** Budget-Split `SUSPICIOUS_LOCAL_BUDGET = 8` / `SUSPICIOUS_TOTAL_BUDGET = 16` — `scan()` erhält ein `limit`-Parameter; Locals-Scan cappt bei 8, der Register-Scan füllt bis zum Total-Cap 16. Register erhalten damit garantiert bis zu 8 suspicious-Werte, egal wie locals-lastig der Frame ist; der Total-Cap bleibt erhalten.
  - **F-47 Teil 2:** Neuer `kind: 'non-crash-stop'`-Hypothesen-Block vor dem Crash-Fallback: wenn keine Crash-Hypothese entsteht und `crashLikely` false ist, wird die tatsächliche Stop-Ursache gemeldet (Evidence `Stop reason: <reason>`), kategorien-passender Titel (`breakpoint`/`entry`/`pause`/`step`/`signal`) und category-appropriate suggested checks; unbekannte Stop-Gründe werden explizit als `unrecognized` markiert. Leere Listen für Nicht-Crash-Stops entfallen.
- **Tests (6 neu in `test/diagnosis-quality-regression.test.mjs`, rote Phase 5/6 fail verifiziert, grüne Phase 6/6 pass):**
  - F-30 String-Exception → strukturiertes `{description}`, kein `'0' in exception` (Zeichen-Spread), Originaltext erhalten, Hint angehängt.
  - F-30 Number-Exception → Wert unverändert erhalten (rot: alt lieferte `{description: 'access violation'}` und verlor `5`).
  - F-30 Record-Exception → Spread-und-Hint-Verhalten bleibt + Idempotenz (grüner Anker-Test).
  - F-47 Budget: 20 Null-Locals + 10 Null-Register → exakt 8 Locals + 8 Register = 16 Total (rot: 16 Locals, 0 Register).
  - F-47 Breakpoint-Stop → `kind: 'non-crash-stop'`, Titel matcht `/breakpoint/i`, Evidence enthält `Stop reason: breakpoint` (rot: leere Liste).
  - F-47 Unbekannter Stop-Grund (`gizmo`) → `category: 'unknown'`, Titel matcht `/unrecognized/i`, Evidence enthält `Stop reason: gizmo` (rot: `hypotheses[0]` undefined).
- **Betroffene Dateien:** `src/dap/postmortem-normalization.ts`, `src/diagnostics/analyze-snapshot.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), neu `test/diagnosis-quality-regression.test.mjs`
- **Commit:** `ff6ae55` `fix(diagnostics): normalize postmortem exceptions safely and report non-crash stop reasons`
- **Testkommando/Ergebnis:** `node --test test/diagnosis-quality-regression.test.mjs` → rot **5/6 fail** (Record-Test grün als Anker), nach Build **6/6 pass**; `npm run check` → **333 Tests, 324 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 41 Links OK; check:package v0.19.4, 52 Module
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Der Non-Crash-Block ist bewusst konservativ (nur Stop-Grund + generische Checks, keine Rate-Aussagen) — keine erfundene Ursache. Der Budget-Split verschiebt suspicious-Werte bei locals-lastigen Frames hin zu Register-Evidenz (bewusste Priorität: Register sind bei Pointer-Fehlern die tragfähigere Evidenz); der Total-Cap von 16 bleibt. `non-crash-stop` ist ein neuer Hypothesen-`kind`-Wert — Clients, die `kind` hart parsen, sollten unbekannte Werte tolerieren (keine Breaking-Änderung an bestehenden Feldern).

---

### P2.05 — F-37/F-38/F-39/F-40 Laufzeit-Workflows

- **Status:** abgeschlossen (2026-12-08)
- **Befund (drei CONFIRMED, einer SUSPECTED → durch roten Test bestätigt):**
  - **F-37 (`src/tools/advanced-runtime.ts`, CONFIRMED):** `progressProbe` behandelte einen Target-Exit während des continue/pause-Zyklus als harten Fehler: lief kein Thread mehr zum Pausern, flog `'Target exposed no thread to pause during progress probing.'`; ein pause-Fehler (z. B. Adapter meldet Exit) warf direkt. Die vor dem Exit gesammelten Samples — gültige Evidenz — gingen verloren.
  - **F-38 (`src/tools/hang-diagnostics.ts`, CONFIRMED):** `captureAllThreadHangEvidence` sliceete die Thread-Liste auf `maxThreads` und gab nur das Array zurück — bei 5 Threads und `maxThreads: 2` waren 3 Threads still gedroppt, ohne dass Caller oder Agent den Verlust sahen.
  - **F-39 (`src/tools/runtime-v2.ts`, CONFIRMED):** `reverseLifetime` cappte jeden `stepBack` fest auf `15_000` ms; der aggregierte `timeoutMs` von `debug_trace_lifetime` (Default 60 s) begrenzte den Reverse-Walk nicht — 3 Schritte konnten bis zu 45 s brauchen und ein kleines `timeoutMs` wurde ignoriert.
  - **F-40 (`src/tools/value-tracing.ts`, SUSPECTED → CONFIRMED):** `traceValue` pinnte `options.threadId` in `snapshotOptions` und gab ihn pro Iteration an `findWriter` weiter. Nach einem Threadwechsel (Data-Breakpoint-Stop auf Thread 8 bei initialem Thread 7) inspizierte der zweite Writer-Watch weiterhin Thread 7 statt des Event-Trauds — der Input-Schema-Text versprach bereits „Writer snapshots follow the actual stopped event thread".
- **Fix:**
  - **F-37:** `progressProbe` erkennt `exited`/`terminated` jetzt strukturell: vor jedem continue wird `lastEventSeq` gemerkt (Seq-basierte Filterung nach der Lektion aus `c6e4cd5`), danach wird das letzte terminale Event gesucht. Bei Exit bricht der Probe mit `classification: 'target-exited'` (bzw. `'target-terminated'`) ab; die bis dahin gesammelten Captures bleiben als Evidenz erhalten, `terminalEvent` meldet Event-Art + `exitCode`. Ein pause-Fehler ohne terminales Event wird als `classification: 'pause-failed'` + `pauseFailure`-Text reportet statt zu werfen. Output-Schema-Enum um die drei neuen Klassifikationen + optionale `terminalEvent`/`pauseFailure`-Felder erweitert.
  - **F-38:** `captureAllThreadHangEvidence` gibt jetzt `{ threads, truncated, totalThreads, capturedThreads }` zurück (neuer Typ `HangThreadEvidenceCapture`). `captureAndAnalyze` reicht das Evidence-Array unverändert als `evidence` weiter und ergänzt `threadEvidenceTruncation: { truncated, totalThreads, capturedThreads }` im Tool-Output; `debugThisHangOutputSchema` erhält das optionale Feld, die `maxThreads`-Beschreibung verweist auf den Truncation-Marker.
  - **F-39:** `reverseLifetime` läuft jetzt in `runWithDapOperationContext({ label: 'reverse-lifetime:<name>', timeoutMs })`; jeder Schritt prüft `operation.throwIfAborted()` und verwendet `operation.remainingMs(15_000)` als Schritt-Timeout. Der Handler reicht `args.timeoutMs` durch — der aggregierte Deadline-Bound gilt jetzt auch für den Reverse-Walk (jeder Schritt ≤ Rest-Deadline, mindestens 1 ms).
  - **F-40:** `snapshotOptions` pinnt kein `threadId` mehr; nur der initiale Snapshot respektiert `options.threadId` (via separates `initialSnapshotOptions`). Jeder `findWriter`-Aufruf nutzt `currentSnapshot.thread.id`, womit der Writer-Watch pro Iteration dem Thread des letzten Stopped-Events folgt (`runtimeSnapshot`/`findWriter` resolveen den Event-Thread ohnehin; `find-writer` cappt den After-Snapshot auf `stopped.threadId ?? selectedThreadId`).
- **Tests (7 neu in `test/runtime-workflows-regression.test.mjs`, rote Phase 6/6 fail verifiziert, grüne Phase 7/7 pass):**
  - F-37 Target-Exit → `classification: 'target-exited'`, Captures überleben, `status.adapterRunning` gesetzt (rot: Throw `'target exited'` vom pause).
  - F-37 Pause-Fehler ohne Exit → `classification: 'pause-failed'`, `pauseFailure: 'pause timed out'`, Captures erhalten (rot: Throw).
  - F-38 5 Threads, `maxThreads: 2` → `truncated: true`, `totalThreads: 5`, `capturedThreads: 2`, `threads.length: 2` (rot: flaches Array ohne Marker).
  - F-38 Tool-Handler → `structuredContent.threadEvidenceTruncation.truncated === true` + Counts (rot: Feld undefined).
  - F-39 `timeoutMs: 2000`, `reverseSteps: 3` → alle `stepBack`-Timeouts in `(0, 2000]` (rot: `15000, 15000, 15000`).
  - F-39 Deadline-Abort (`timeoutMs: 1000`, ein Schritt verbraucht 1200 ms) → strukturierter Fehler `/deadline exceeded/i`, der Walk stoppt nach exakt 1 Schritt (DoD-„Cancel-Tests"; nach dem Fix ergänzend verifiziert, 1202 ms Laufzeit).
  - F-40 `threadId: 7`, Stopped-Event meldet Thread 8 → zweiter Writer-Watch inspiziert Thread 8 (`snapshots[3].threadId === 8`) (rot: 7).
- **Betroffene Dateien:** `src/tools/advanced-runtime.ts`, `src/tools/hang-diagnostics.ts`, `src/tools/runtime-v2.ts`, `src/tools/value-tracing.ts`, `src/tools/agent-output.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), neu `test/runtime-workflows-regression.test.mjs`
- **Commits:** `54e7e32` `fix(tools): report terminal exits, hang truncation, and event-thread writer follows` + `b6cffdb` `test(tools): cover the aggregate deadline abort for reverse lifetime walks`
- **Testkommando/Ergebnis:** `node --test test/runtime-workflows-regression.test.mjs` → rot **6/6 fail**, nach Build **6/6 pass**; siebter Cancel-Test anschließend → **7/7 pass**; `npm run check` → **340 Tests, 331 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 41 Links OK; check:package v0.19.4, 52 Module
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** F-37: terminale Erkennung hängt an `exited`/`terminated`-Events in `recentEvents` (Cap 25) — Seq-Filterung ab `lastEventSeq` verhindert Alt-Treffer; bei Early-Exit sind die Captures bewusst nur Teildaten, die Klassifikation nennt den Grund. F-38: `threadEvidenceTruncation` ist rein additiv (optionales Feld); `evidence` bleibt ein Array. F-39: bei kleiner Aggregate-Deadline kann ein Einzelschritt auf 1 ms geclampt werden und als strukturierter Tool-Fehler enden — die Deadline bleibt die maßgebliche Grenze. F-40: `options.threadId` pinnt jetzt nur den initialen Snapshot (im Input-Schema-Text dokumentiert); nach dem ersten Stopped-Event folgt der Trace ausschließlich dem Event-Thread.

---

### P2.06 — Auditabschluss F-1–F-48

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** Vorherige Fix-Commits, P1/P2-Arbeit und F-29 zusammenführen; jede ID braucht Commit+Test, nachvollziehbare Nicht-Reproduzierbarkeit oder konkreten BLOCKED-Eintrag; separater Re-Audit mit frischem Blick auf `src/dap`, `src/tools`, `src/adapters` und `src/diagnostics`.
- **Korrektur vorab:** Die P0.04/P0.05-Journal-Einträge hatten die Commit-Zuordnungen F-10/F-11 ↔ F-12 vertauscht (`a5becf0`/`bc7d1e1` gedreht). Tatsächlich laut Git-Historie: `bc7d1e1` = „align runtime-v2 tool contracts" (F-10/F-11), `a5becf0` = „let rr replay readiness honor readyTimeoutMs" (F-12). Beide Stellen (P0.04-Liste und P0.05-Tabelle) korrigiert.

**Finale Matrix F-1–F-48 (48 IDs, keine fehlt, kein BLOCKED):**

| ID | Schwere | Commit | Korrekturpfad (aktuell) | Regressionstest |
|---|---|---|---|---|
| F-1 | P1 | `48bd154` | `src/diagnostics/path-normalization.ts` | safety-regression |
| F-2 | P1 | `9db17f5` | `src/tools/find-writer.ts` | find-writer-regression |
| F-3 | P2 | `7b10396` | `src/tools/find-writer.ts` | find-writer-regression |
| F-4 | P2 | `c269a6b` | `src/dap/guarded-session.ts` | safety-regression |
| F-5 | P2 | `fd3a2db` | `src/dap/session.ts` | thread-stop-wait-regression |
| F-6 | P2 | `a53c255` | `src/dap/connection.ts` | transport-regression |
| F-7 | P2 | `c6e4cd5` | `src/diagnostics/runtime-v2.ts` | thread-timeline-regression |
| F-8 | P2 | `ca548bd` | `src/diagnostics/address-parser.ts` | address-parser-regression |
| F-9 | P2 | `37777f4` | `src/tools/agent-diagnostics.ts` | agent-diagnostics-regression |
| F-10 | P2 | `bc7d1e1` | `src/tools/runtime-v2.ts` | tool-lifecycle-regression |
| F-11 | P2 | `bc7d1e1` | `src/tools/runtime-v2.ts` | tool-lifecycle-regression |
| F-12 | P2 | `a5becf0` | `src/adapters/rr-replay.ts` | rr-subprocess-regression |
| F-13 | P2 | `8641ab8` | `src/tools/run-to-stop.ts` | run-to-stop-regression |
| F-14 | P2 | `aaeb22f` | `src/index.ts` | stdio-fatal-exit-regression |
| F-15 | P2 | `9a5f726` | `src/diagnostics/runtime-diff.ts` | runtime-diagnostics-regression |
| F-16 | P2 | `e86e17c` | `src/diagnostics/intelligent-diagnosis.ts` | intelligent-diagnosis-regression |
| F-17 | P3 | `9b80217` | `src/diagnostics/symbol-doctor.ts` | symbol-doctor-regression |
| F-18 | P2 | `ef5d9c0` | `src/diagnostics/autonomous-cycle.ts` | autonomous-cycle-regression |
| F-19 | P2 | `06844e0` | `src/diagnostics/runtime-v2.ts` + `address-parser.ts` | runtime-v2-regression |
| F-20 | P3 | `62780f5` | `src/evidence-bundle.ts` | evidence-import |
| F-21 | P3 | `854d19e` | `src/logger.ts` | logger-security |
| F-22 | P3 | `854d19e` | `src/logger.ts` | logger-security |
| F-23 | P3 | `358f8e9` | `src/server.ts` | resource-timeout-contract-regression |
| F-24 | P3 | `30fc482` | `src/tools/runtime-v2.ts:35` (Audit-Zeitpfad: `src/toolset.ts`) | tool-annotation-matrix (Verankerung; vor dem Audit bereits gefixt) |
| F-25 | P3 | `62780f5` | `src/evidence-bundle.ts` | evidence-import |
| F-26 | P3 | `13b10ea` | `src/evidence-bundle.ts` | evidence-import |
| F-27 | P3 | `62780f5` | `.gitignore` | evidence-import |
| F-28 | P3 | `62780f5` | `README.md` | evidence-import |
| F-29 | P3 | — (Bereinigung) | Repo-Root (Junk-Dateien) | Repo-Scan; alle 5 Junk-Dateien weg, keine junk-getrackten Dateien (P0.04 verifiziert) |
| F-30 | P3 | `ff6ae55` | `src/dap/postmortem-normalization.ts` | diagnosis-quality-regression |
| F-31 | P3 | `9b00985` | `src/dap/hol-guard-policy.ts` | hol-guard-security-regression |
| F-32 | P3 | `358f8e9` | `src/dap/session.ts` | resource-timeout-contract-regression |
| F-33 | P3 | `9b80217` | `src/adapters/lldb-dap.ts`, `codelldb.ts` | adapter-config-regression |
| F-34 | P3 | `358f8e9` | `src/adapters/rr.ts`, `rr-replay.ts` | rr-subprocess-regression (3 Tests ohne ID-Label: non-empty reason, maxBuffer-Cap, Exit-Event statt delay) |
| F-35 | P3 | `9b80217` | `src/adapters/gdb-dap.ts` | adapter-config-regression |
| F-36 | P3 (SUSP.) | `34b55cd` | `src/adapters/codelldb-dump.ts` | adapter-config-regression (rot reproduziert vor Fix) |
| F-37 | P3 | `54e7e32` | `src/tools/advanced-runtime.ts` | runtime-workflows-regression |
| F-38 | P3 | `54e7e32` | `src/tools/hang-diagnostics.ts` | runtime-workflows-regression |
| F-39 | P3 | `54e7e32` + `b6cffdb` | `src/tools/runtime-v2.ts` | runtime-workflows-regression (inkl. Cancel-Test) |
| F-40 | P3 (SUSP.) | `54e7e32` | `src/tools/value-tracing.ts` | runtime-workflows-regression (rot reproduziert vor Fix) |
| F-41 | P3 | `30fc482` | `src/tools/register-session-tools.ts` | tool-annotation-matrix |
| F-42 | P3 | `34b55cd` | `src/tools/register-dump-tools.ts` | tool-lifecycle-regression (`replacedSession`-Tests) |
| F-43 | P3 | `34b55cd` | `src/tools/child-debug.ts` | child-debug-regression |
| F-44 | P3 (SUSP.) | `34b55cd` | `src/tools/register-differential-tools.ts` | differential-tools-regression (rot reproduziert vor Fix) |
| F-45 | P3 | `30fc482` | `src/tools/register-lldb-dap-tools.ts` | tool-annotation-matrix |
| F-46 | P3 (SUSP.) | `34b55cd` | `src/tools/register-gdb-dap-tools.ts` | gdb-dap-tools-regression (rot reproduziert vor Fix) |
| F-47 | P3 | `ff6ae55` | `src/diagnostics/analyze-snapshot.ts` | diagnosis-quality-regression |
| F-48 | P3 | `13b10ea` | `src/evidence-bundle.ts` | evidence-import |

- **Bilanz:** 14 vor-Audit-Fixes (P0.04, davon F-10/F-11/F-12 mit korrigierter Zuordnung) + 1 bereinigt (F-29) + 33 in P1.01–P1.12 und P2.01–P2.05 gefixt = **48/48**; alle vier SUSPECTED-IDs (F-36/F-40/F-44/F-46) wurden vor dem Fix durch rote Tests reproduziert und danach grün.
- **Testverifikation der Matrix-Zuordnungen (grep-Belege):** F-16 → `intelligent-diagnosis-regression.test.mjs` (exact-address/address-span/nearest-address/UNC), F-19 → `runtime-v2-regression.test.mjs` (multi-segment ranges, BigInt exakt), F-42 → `tool-lifecycle-regression.test.mjs` (`replacedSession`), F-23/F-32 → `resource-timeout-contract-regression.test.mjs` (closeAll-Ergebnisse, requestTimeoutMs-Vertrag), F-34 → `rr-subprocess-regression.test.mjs` (Zeilen 126/143/164), F-20/F-25/F-26/F-27/F-28/F-48 → `evidence-import.test.mjs`.
- **Re-Audit (frischer Blick):** abgeschlossen — vollständiger Bericht im Unterabschnitt „P2.06 Re-Audit" unten; Ergebnis: Matrix hält 48/48, fünf neue Befunde N-1 bis N-5 (1× P2, 4× P3), keine offenen P0/P1.
- **Testkommando/Ergebnis:** keine Code-Änderungen in P2.06 (Gate der letzten Quelle: `npm run check` @ `a17f0b9` → 340 Tests, 331 pass, 0 fail, 9 skip, Exit 0); Matrix-Verifikation per `git --no-pager log` + grep über `test/`.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; alle 48 IDs haben Commit+Test oder dokumentierte Bereinigung, keine P1/P2-Risiken ungeklärt.

---

#### P2.06 Re-Audit (frischer Blick)

- **Methode:** Fresh-Eyes-Statik-Review (read-only, `read_file`/`grep_search`) aller 43 Module in `src/dap`, `src/tools`, `src/adapters`, `src/diagnostics` plus der Wurzelmodule `remote-endpoint.ts`/`local-path.ts`; Fix-Fenster `48bd154..a17f0b9`; Matrix-Abgleich per grep über `test/` und dieses Journal. Kein Build/Testlauf im Agenten (reine Inspektion); alle Zeilenangaben direkt im Code verifiziert.
- **Matrix-Verifikation:** F-1–F-48 hält **48/48** — 47 IDs mit Commit + Regressionstest (u. a. F-1 `48bd154`, F-12 `a5becf0`, F-18 `ef5d9c0`; F-36/F-40/F-44/F-46 rot reproduziert vor dem Fix), F-29 bereinigt verifiziert (alle 5 Junk-Dateien weg, keine junk-getrackten Dateien). **Kein BLOCKED, keine Lücke.**
- **Verifizierte Nicht-Probleme (unabhängig bestätigt):** Die fünf jüngsten Fixes sind sound — F-37 seq-Filterung (`advanced-runtime.ts:240, 281-299`, Re-Check nach pause-Fehlschlag, Terminal vor `pause-failed`), F-38 Truncation-Reporting (`hang-diagnostics.ts:353-355, 434-446`), F-39 Aggregate-Deadline (`runtime-v2.ts:67`), F-40 Event-Thread-Pinning (`value-tracing.ts:58-60, 80`), Operation-Context-Skew/Clamps (`operation-context.ts:3, 33, 65, 71-75`). Zusätzlich unauffällig: Timer-/Listener-Cleanup in allen Wait-Pfaden, unhandled rejections (`void …catch`), doppeltes `adapterExit` (Generierungs-Guard), GDB-Deferred-Launch, 16MiB-Framing, HOL-Guard-Fail-Closed, Remote-Allowlist, Discovery/Version-Parsing. **src/diagnostics: keine neuen Befunde** (Fingerprints v2, F-47-Budget-Split, Zyklus-State-Machine, Pointer-Provenance, Deadlock-Heuristik, Pfad-/Adress-Parsing).
- **Neue Befunde jenseits der Matrix:**

| ID | Sev | Datei:Zeile | Befund | Status |
|---|---|---|---|---|
| N-1 | **P2** | `src/adapters/rr-replay.ts:76, 91-101, 57` | Spawn-`error` (ENOENT/EACCES) lässt `this.child` als Zombie stehen (`hasExited()` bleibt `false`, kein `exit`-Event); nächster `start()` wirft fälschlich „already running"; Aufrufer `runtime-v2.ts:267` außerhalb try/catch | gefixt (als F-49, siehe Nachzügler-Unterschnitt unten) |
| N-2 | P3 | `src/adapters/rr-replay.ts:104-115` | Ready-Loop endet nach `readyTimeoutMs` natürlich; `status()` meldet `running: true` unbestätigt (Widerspruch Kommentar `:111-112`) | gefixt (`readyConfirmed`-Flag) |
| N-3 | P3 | `src/tools/runtime-v2.ts:61-65` | `decodeMemory` nutzt lenient `Buffer.from(…, 'base64')` statt `decodeBase64Strict` (`register-debug-tools.ts:76`) — malformed Adapter-Base64 verschwindet stillschweigend | gefixt (geteilter Strict-Decoder) |
| N-4 | P3 | `src/dap/request-policy.ts:29` + `src/adapters/codelldb-dump.ts:21` | `\$`-Escaping (LLDB-korrekt) passt nicht in die Inspect-only-Allowlist-Regex (`\\["\\]`) → `$`-Pfade im inspect-only-Mode abgelehnt (fail-closed) | gefixt (Escape-Klasse erweitert) |
| N-5 | P3 | `src/tools/advanced-runtime.ts:281-299` (`progressProbe`); `src/tools/runtime-v2.ts:97` (`captureTimeline`) | Kein aggregierter Operation-Context-Deadline (Worst Case ≈ samples × timeout, ~400 s); Sekundäreffekt: >200 Events können `exited` aus der gedeckelten Historie drängen → `pause-failed` statt `target-exited` | gefixt (Aggregate-Deadline + Sticky-Terminal-Tracker) |

- **RC-Einschätzung des Audit-Agenten:** „Release-tauglich" — keine offenen P0/P1; N-1 mit Regressionstest vor/rc-nach fixen (als F-49 aufnehmen), N-2 bis N-5 als Nachzügler-Commit, danach `npm run check` als finales Gate.

#### N-1 bis N-5 — Nachzügler-Fixes aus dem Re-Audit (2026-12-08)

- **Status:** abgeschlossen
- **Auftrag:** Alle fünf Re-Audit-Befunde fixen, Regressionstests verankern, finales Gate (`npm run check`).
- **Änderungen:**
  - **N-1 (P2, = F-49):** `src/adapters/rr-replay.ts` — der Spawn-`error`-Handler räumt `this.child` ab, solange es noch dasselbe Kind ist. Ein ENOENT/EACCES-Spawn lässt keinen Zombie mehr zurück (`exitCode`/`signalCode` bleiben `null`, kein `exit`-Event), der den nächsten `start()` fälschlich mit „already running" blockiert.
  - **N-2 (P3):** `readyConfirmed`-Flag in `ManagedRrReplay` — bei `start()` zurückgesetzt, auf `true` gesetzt, sobald das Readiness-Muster observed wird; `status()` meldet den Wert. Ein stiller Adapter meldet sich nicht mehr unbestätigt bereit.
  - **N-3 (P3):** `decodeBase64Strict` aus `src/tools/register-debug-tools.ts` exportiert und in `decodeMemory` (`src/tools/runtime-v2.ts`) verwendet — malformed Adapter-Base64 (`Länge % 4 === 1`, ungültige Zeichen, überzählige Padding) wirft jetzt eine `DapError` statt Bytes stillschweigend zu verlieren; `formatMemoryResult` teilt denselben Strict-Pfad.
  - **N-4 (P3):** `CODELLDB_DUMP_COMMAND` in `src/dap/request-policy.ts` — die Escape-Klasse akzeptiert jetzt `\$` (wie `quoteLldbPath()` es für LLDB-Variablenersetzung emittiert) in beiden Quote-Gruppen; unbekannte Escapes (`\b`), Suffix-Junk und Steuerzeichen bleiben fail-closed abgelehnt.
  - **N-5 (P3):** `progressProbe` (`src/tools/advanced-runtime.ts`) und `captureTimeline` (`src/tools/runtime-v2.ts`) laufen in `runWithDapOperationContext` mit aggregiertem Deadline (samples × (2 × Resume-Budget + Intervall + 2 × Request-Timeout)); Continue/Pause-Timeouts über `operation.remainingMs()` geklemmt, `throwIfAborted()` pro Iteration. Sekundäreffekt behoben: neuer Sticky-Tracker `DapConnection.lastTerminalEvent` hält `exited`/`terminated` über das 200-Events-Limit hinaus — ein Output-Flood kann das Terminal-Event nicht mehr aus der Historie drängen (korrektes `target-exited` statt `pause-failed`); beide Sampling-Schleifen lesen den Tracker statt der gedeckelten Historie.
- **Tests:** Neu: `test/rr-replay-spawn-error-regression.test.mjs` (N-1/F-49: Cross-Platform-Guard verankert den Zombie-State + Linux-E2E mit verschwundener Fixture), `test/strict-base64-memory-regression.test.mjs` (N-3: Strict-Decoder-Grenzfälle + `debug_cpp_object` End-to-End). Erweitert: `test/rr-subprocess-regression.test.mjs` (N-2: `readyConfirmed`-Assertions in beiden Readiness-Pfaden), `test/security.test.mjs` (N-4: Dollar-Escapes + generierte `$`-Pfad-Konfiguration + Fail-Closed-Kontrollen), `test/runtime-workflows-regression.test.mjs` (N-5: Probe bricht an der aggregierten Deadline ab), `test/thread-timeline-regression.test.mjs` (N-5: Sticky-Tracker über dem Cap, Timeout-Clamps, direkter `DapConnection`-Tracker-Test mit 250-Event-Flood und echtem Adapter-Prozess).
- **Testkommando/Ergebnis:** Ziel-Suiten `node --test test/strict-base64-memory-regression.test.mjs test/security.test.mjs test/runtime-workflows-regression.test.mjs test/thread-timeline-regression.test.mjs` → 24/24 pass (erster Lauf: 1 Race im direkten Tracker-Test, behoben durch deterministisches Warten auf den vollständigen Flood). Finales Gate `npm run check` → **445 Tests, 434 pass, 0 fail, 11 skip**, 52 Module, 0 Strict-Diagnosen, Docs-/Package-Checks grün.
- **Commit:** `e294ddd` `fix(adapters,dap,tools): resolve re-audit findings N-1 through N-5`
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Keine neuen. Der N-1-E2E-Test läuft nur unter Linux (CI-Plattformen decken das ab); der Cross-Platform-Guard verankert den Zombie-State zusätzlich auf allen Plattformen.

---

### P2.07 — Session-Isolation / Concurrency

- **Status:** abgeschlossen (2026-12-08)
- **Befund:** Die Suite `session-concurrency-regression` deckte Registry-Routing (32 überlappende Requests über 4 Sessions), gerenderte Proxy-Isolation, Busy-Close-Guard, Closing-Guard, Disconnect-Fehler-Retry und closeAll-Best-Effort bereits ab. **Nicht** mit echten Objekten verankert waren: (1) der Fail-Fast-Lock selbst (konkurrierender Lifecycle-Request → deterministischer Fehler statt Deadlock), (2) Lock-Freigabe nach fehlgeschlagener Aktion, (3) Reentrancy verschachtelter Aufrufe, (4) Per-Session-Lock-Unabhängigkeit, (5) die Detach-vs-Terminate-Weitergabe in `close`/`closeAll`, (6) die Sichtbarkeit des `lifecycleOperation`-Markers bei gleichzeitigen Reads.
- **Fix:** Keine Source-Änderung nötig — alle sieben neuen Tests verankern bestehende Verträge (Anchor-Tests). Rote Phase: 4/7 Tests scheiterten zuerst wegen eines Test-Bugs (falsche `assert.equal`-Argumentreihenfolge: Wert vs. Meldung statt Wert vs. Erwartung + Meldung) — im Test korrigiert, Source unverändert.
- **Tests (7 neu in `test/session-concurrency-regression.test.mjs`, Suite jetzt 22 Tests):**
  1. `close('x', false)` → `disconnect(false)` (Detach); `close('x')` → `disconnect(true)` (Terminate) — Registry gibt die Entscheidung durch.
  2. `closeAll()` detached per Default (`[false, false]` für Default- + created-Session) — Shutdown terminatorst Debuggees nicht.
  3. Konkurrierender Lifecycle-Request schlägt fail-fast mit `/Cannot attach while lifecycle operation 'start' is already in progress/` fehl; nach Abschluss des Owners ist der Lock frei (`reset` läuft).
  4. Fehlgeschlagene Operation (`launch` wirft) gibt den Lock frei — der nächste Request (`attach`) succeeds.
  5. Verschachtelte Lifecycle-Aufrufe aus derselben Async-Transaktion bleiben reentrant (`open-dump` → `start`); danach sauber freigegeben.
  6. Locks sind per Session: eine busy Session blockiert eine idle Session nicht.
  7. Gleichzeitiger Read meldet `lifecycleOperation: 'launch'` während der Mutation und `undefined` danach; `adapterRunning: false` ohne Adapter.
- **Betroffene Dateien:** `test/session-concurrency-regression.test.mjs` (+93 Zeilen, kein Source-Change)
- **Commit:** `2444e34` `test(dap): anchor the fail-fast lifecycle lock and detach/terminate contract`
- **Testkommando/Ergebnis:** `node --test test/session-concurrency-regression.test.mjs` → rot 18/22 pass (4 Test-Argumentfehler), nach Korrektur **22/22 pass**; `npm run check` → **347 Tests, 338 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 41 Links OK; check:package v0.19.4, 52 Module
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** none; das Lock-Modell ist bewusst Fail-Fast (keine FIFO-Warteschlange) — konkurrierende Requests erhalten einen deterministischen Fehler statt zu warten oder zu blockieren. Die DoD-Forderungen „FIFO/Deadlock" sind durch den No-Deadlock-Beleg (Test 3) und die deterministische Fehlermeldung erfüllt; „fail-fast lock cancellation" durch Tests 3/4 (Freigabe nach Erfolg und nach Fehlschlag).

---

### P2.08 — Adapter-Capabilities und Fallbacks

- **Status:** abgeschlossen (2026-12-08)
- **Befund:** Die Capability-Gates (`assertCapability` in `src/dap/session.ts`) waren für 10 Requests implementiert (function/instruction/data breakpoints, stepBack, reverseContinue, modules, disassemble, readMemory, exceptionInfo), die launch/attach-Reihenfolge handhabte beide GDB- und LLVM-Varianten inkl. deferred-launch-Erkennung, und `runtimeSnapshot` übersprang unsupported modules/disassembly/exceptionInfo — aber nichts davon war getestet: kein Gate-Fehler-Test, kein Positiv-Kontroll-Test, kein Launch ohne `configurationDone`, kein Snapshot-Fallback-Test. Zudem gab es keine dokumentierte Adapter-Feature-Matrix.
- **Fix:** Keine Source-Änderung nötig (Verträge existierten bereits) — 4 neue Tests, 2 neue Fixtures, neue Doku `docs/adapter-capabilities.md` (Bridge-Verhaltens-Matrix pro Capability, quellengestützt aus `src/dap/session.ts`; Adapter-Abschnitte mit dokumentierten Reihenfolge-Quirks, Core-File-Anforderungen und CI-Verifikationen; Hinweis, dass `Initialize` die einzige Runtime-Wahrheit ist) + README-Tabellenzeile.
- **Tests (4 neu in `test/adapter-capabilities-regression.test.mjs`, alle beim ersten Lauf grün — Anchor-Tests):**
  1. Alle 10 nicht unterstützten Capabilities werden mit einem actionable `DapError` abgelehnt (Capability + Request im Text) — kein falscher Success, keine Endlosschleife (sofortiger Fehler statt Retry).
  2. Positiv-Kontrolle: `readMemory` gegen die Memory-Fixture liefert den Adapter-Payload (`data: '41424344'`) — das Gate lehnt nicht alles ab.
  3. Fixture ohne `configurationDone`-Support: Launch completion ohne je `configurationDone` zu senden; Session bleibt `configured`.
  4. Snapshot mit `includeModules`/`includeDisassembly` ohne Support: Felder absent, kein Fehler, Frame-Evidenz bleibt erhalten.
- **Fixtures (neu, deterministisch, echte Adapter getrennt):** `fixtures/fake-dap-adapter-no-configdone.mjs` (configDone=false, Launch sofort nach initialized), `fixtures/fake-dap-adapter-memory.mjs` (readMemory=true + deterministische Bytes).
- **Betroffene Dateien:** neu `test/adapter-capabilities-regression.test.mjs`, neu `fixtures/fake-dap-adapter-no-configdone.mjs`, neu `fixtures/fake-dap-adapter-memory.mjs`, neu `docs/adapter-capabilities.md`, `README.md` (eine Tabellenzeile)
- **Commit:** `ced897b` `test(adapters): anchor capability gates, configurationDone fallbacks and snapshot skips`
- **Testkommando/Ergebnis:** `node --test test/adapter-capabilities-regression.test.mjs` → **4/4 pass**; `npm run check` → **351 Tests, 342 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs **42 Links OK** (+1 neuer); check:package v0.19.4, 52 Module
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; die Doku beschreibt Bridge-Verhalten (aus `src/dap/session.ts` verifizierbar) + dokumentierte Adapter-Tatsachen (Reihenfolge-Quirks, GDB-18.1-Core-File, CI-Abdeckung) — keine erfundenen Capability-Werte; Runtime-Werte stammen immer aus `Initialize`.

---

### P2.09 — Evidence-first und Diagnose-Richtigkeit

- **Status:** abgeschlossen (2026-12-08)
- **Befund:** `analyze-snapshot.ts` erzeugt 12 Hypothesen-Klassen, aber 9 davon hatten keinen Ground-Truth-Test (invalid-lifetime, invalid-memory-access, stack-exhaustion, zero-divisor, bad-control-flow, explicit-termination, heap-corruption, reported-exception, crash-stop); Hang-Klassifikationen (Busy Loop, I/O-Wait, Deadlock-Kandidat ohne Pointer-Sharing) waren unverankert. Rote Phase deckte **einen echten Bug** auf:
  1. **Bestätigt (rot reproduziert):** Ein ASan-Report `heap-use-after-free` wurde als `segmentation-fault` klassifiziert, weil die generische Signal-Erkennung (`sigsegv` über die exceptionId) vor der spezifischeren Familien-Erkennung lief. Testfehler: erwartet `heap-corruption`, erhalten `segmentation-fault`.
  2. **Verhalten dokumentiert:** Der `crash-stop`-Zweig ist unerreichbar — ein Exception-Stop ohne `exception`-Objekt/`breakMode` liefert `fatality === undefined` → `crashLikely === false` → ehrliches `first-chance-or-configured-exception` mit „break mode: unknown". Der Test verankert dieses Verhalten statt der unerreichbaren Annahme.
- **Fix:** `classify()` in `src/diagnostics/analyze-snapshot.ts` specificity-umgestellt: `access-violation` (Windows SEH) zuerst, dann die konkreten Familien (stack overflow, divide by zero, illegal instruction, heap corruption/double free/use-after-free, abort/assert), zuletzt die generischen Signale (`segmentation fault`/`sigsegv`, `bus error`/`sigbus`). Kein anderes Test-Verhalten geändert (grep-Beleg: kein Test verankerte `segmentation-fault` aus `analyzeRuntimeSnapshot`; `runtime-v2` nutzt eine eigene Klassifikation).
- **Fixtures (neu):** `fixtures/diagnostic-ground-truth.mjs` — 18 Ground-Truth-Builder modelliert an echter Debugger-Ausgabe (MSVC/SEH-Text, GDB-Signale, ASan-Report, MSVC-Poison-Muster `0xfeeefeee`/`0xcdcdcdcd`), ohne erfundene Frames/Variablen.
- **Tests (19 neu in `test/diagnose-ground-truth.test.mjs`):**
  1. Nullpointer (SEH, `this = 0x00000000` als Locals) → `null-dereference`, Confidence `medium`, Evidenz zitiert den echten Wert, unverwandte Locals nicht befördert.
  2. Nullpointer nur in Registern → `null-dereference`, Confidence `low` (Vermutung, nicht Ursache).
  3. Out-of-bounds ohne Null/Poison → `invalid-memory-access`, `medium` (Vermutung).
  4. UAF-Poison (`0xfeeefeee`) und Uninitialisiert-Poison (`0xcdcdcdcd`) → `invalid-lifetime`, `high` (bestätigt).
  5. SIGSTKFLT → `stack-exhaustion` (high); 6. SIGFPE → `zero-divisor` (high); 7. Assertion-Fehler → `explicit-termination` (high); 8. SIGILL → `bad-control-flow` (medium); 9. glibc-Double-Free → `heap-corruption` (high); 10. **ASan `heap-use-after-free` → `heap-corruption` (high) — der rot-reproduzierte Bug**; 11. Unhandled C++-Exception ohne Crash-Keyword → `reported-exception` (high); 12. First-Chance (`breakMode: always`) → genau eine Hypothese, `crashLikely: false`; 13. Exception-Stop ohne Evidenz → nicht als Fatal behauptet, „break mode: unknown" explizit; 14. Confidence-Ranking: Poison `high` > Null-Locals `medium` > Null-Register `low` (bestätigte Ursache von Vermutung getrennt); 15. Keine erfundenen Daten: `faultLocation` spiegelt den Fixture-Frame exakt, Evidenz nur Fixture-Werte, keine Instruktion ohne Disassembly; 16. Busy Loop (Runnable-Projektthread, kein Wait) → `no-deadlock-signal` + Livelock-Hinweis in `nextActions`; 17. Alle Threads in I/O-Waits → `io-wait` (high); 18. Zwei starke Lock-Waits ohne Pointer-Sharing → `deadlock-candidate`, `cycleProven: false` (zyklus nie als bewiesen behauptet); 19. Nullpointer-Heartbeobachtung landet in `nullLike`, nicht in den Adress-Gruppen.
- **Betroffene Dateien:** `src/diagnostics/analyze-snapshot.ts` (Klassifikationsreihenfolge + Kommentare), generierte Spiegel `src/diagnostics/analyze-snapshot.js` + `dist/diagnostics/analyze-snapshot.js`, neu `fixtures/diagnostic-ground-truth.mjs`, neu `test/diagnose-ground-truth.test.mjs`
- **Commit:** `f6bf6e6` `fix(diagnostics): order crash-family classification by specificity before generic signals` (Fix + 19 Tests + Fixtures); Doku-Commit `df538c7`
- **Testkommando/Ergebnis:** `node --test test/diagnose-ground-truth.test.mjs` → rot 17/19 (Bug 1 + falsche crash-stop-Annahme), nach Fix **19/19 pass**; `npm test` → **370 Tests, 361 pass, 0 fail, 9 skip**; `npm run check` → Exit 0, Build 52 Module, strict-Budget 0 Diagnostics, check:docs 42 Links OK, check:package v0.19.4
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; der `crash-stop`-Zweig bleibt als defensive Zukunftssicherheit stehen (aktuell unerreichbar, per Test 13 dokumentiert). Hypothesen-Trennung „bestätigt vs. Vermutung" ist jetzt über Confidence-Ranking (Test 14) und die `limitations`-Felder verankert.

---

### P2.10 — Stress und Failure Injection

- **Status:** abgeschlossen (2026-12-08)
- **Befund:** Die vier genannten Suiten deckten bereits ab: 96 gleichzeitige Requests über 4 echte Subprozesse, einzelne Crash-/Timeout-/Degraded-/Malformed-Zyklen mit Neustart, 125 deterministische Framing-Iterationen (LCG-Seed `0x1234ABCD`), 8 parallele logische Sessions und 22 Concurrency-Verträge. **Fehlten:** deterministische Seeds über die gesamte Lebensdauer, 100+ kontrollierte Lebenszyklen, explizite Erfassung von Peak-RSS/Handles/PIDs/Zeit und Ressourcen-Retentions-Assertions.
- **Erweiterungen (6 neue Tests, alle vier Suiten):**
  1. `adapter-failure-stress`: **100 Seed-Lebenszyklen** (Seed `0xC0FFEE`, LCG 1664525/1013904223) über alle fünf Fault-Injection-Modi; pro Zyklus eigener Adapter-PID über `connection.pid` erfasst, Moduszählung deterministisch verankert (`{healthy:18, crash:28, timeout:15, degraded:18, malformed:21}`), RSS-Mittel erster vs. letzter 20Samples < 16 MB (keine Retention), finaler RSS < Baseline+64 MB, offene Handles ≤ Baseline+4, elapsed < 140 s (kein Hang). Nur eigene Subprozesse werden beendet (`connection.stop()`), keine Systemprozesse.
  2. `session-stress`: **120 sequentielle In-Process-Lebenszyklen** (Seed `0x5EED` für Payload-Varianten): create→record→close, `session.hits===1` pro Lebenszyklus, RSS-Wachstum < 8 MB, Handles ≤ Baseline+2, Registry bleibt auf `['default']`.
  3. `session-stress`: **240 Seed-Churn-Operationen** (Seed `0xBEEF`) über einem Pool ≤ 6 Sessions (create/close/request gemischt) — kein Deadlock, konsistenter Endzustand, Pool immer ≤ 6.
  4. `dap-fuzz`: **100 Seed-einzelbyte-Header-Korruptionen** — fail-closed ohne Throw aus dem stdout-Handler, Puffer nie größer als die zugeführten Daten, ≤ 2 Fehler pro Feed, mindestens eine Korruption ausgelöst (Reproducibility über Seed).
  5. `dap-fuzz`: **Truncated-Frame-Vertrag** — halber Frame emittiert nichts und bleibt im Puffer; die Hälfte vervollständigt die Nachricht exakt einmal ohne Residuen.
  6. `session-concurrency-regression`: **120 Seed-guarded-Lebenszyklen** (Seed `0xC0DE`) über echte `GuardedDapSession`-Instanzen — `lifecycleOperation`-Marker nach jedem Zyklus `undefined` (kein Lock-Leak), keine Handle-Retention, Registry ohne Residuen.
- **Rote Phase:** 1 Fehlschlag — die vorab berechnete Moduszählung Stammt aus dem LCG-Zustand nach 10 Zeichen-Takes statt nach frischem Seed; aus frischem Zustand neu berechnet und im Test verankert. Alle anderen 5 Tests grün beim ersten Lauf.
- **Betroffene Dateien:** `test/adapter-failure-stress.test.mjs` (+1 Test), `test/session-stress.test.mjs` (+2 Tests, geteilte `factory()`/`seededRandom()`-Helfer), `test/dap-fuzz.test.mjs` (+2 Tests), `test/session-concurrency-regression.test.mjs` (+1 Test) — keine Source-Änderungen
- **Commit:** `87f26f4` `test(stress): add seeded 100+ lifecycles with bounded resource tracking`
- **Testkommando/Ergebnis:** `node --test` der vier Suiten → 36/36 pass; `npm test` → **376 Tests, 367 pass, 0 fail, 9 skip**; `npm run check` → Exit 0, Build 52 Module, strict-Budget 0 Diagnostics, check:docs 42 Links OK, check:package v0.19.4
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; die 100-Subprozess-Lebenszyklen dauern ~30–60 s auf Windows (im 150-s-Timeout gebunden) — CI-Laufzeit akzeptabel. RSS-Schwellen (8/16/64 MB) sind bewusst generous, um GC-/Plattformrauschen zu tolerieren; die Handle-Zählung ist die stärkere Retentions-Aussage.

---

## P3 — Qwen Code, MCP-Kompatibilität, native Validierung und Performance

### P3.01 — Qwen-Extension E2E

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** qwen-extension.json, npm-Tarball und GitHub-Installationsform in isoliertem Qwen-Profil prüfen; `${extensionPath}`-Auflösung, CWD, Windows-Pfade mit Leerzeichen, Upgrade, Restart, Entfernung. DoD: Qwen erkennt MCP und nativen Skill; `debug_status` erfolgreich via echtem Client; keine globale Nutzerkonfiguration überschrieben.
- **Isolierung:** `QWEN_HOME=C:\Users\SPK\AppData\Local\Temp\qwen-p301-home` (nicht `QWEN_DIR` — die CLI liest `QWEN_HOME` über `Storage.getGlobalQwenDir()`); `settings.json` aus dem Globalprofil kopiert, `trustedFolders.json` neu angelegt (siehe Befund 3).
- **Befunde und Fixes:**
  1. **Bundled Dependencies:** Die Qwen-CLI installiert für Erweiterungen **kein** `npm install` — `node dist/index.js` lief mit `ERR_MODULE_NOT_FOUND: @modelcontextprotocol/server`. Fix: `bundledDependencies` in `package.json` (`@modelcontextprotocol/server`, `@vscode/debugprotocol`, `zod`) → Tarball shippt `node_modules/` selbst (199,6 kB/112 Dateien → 3,2 MB/1111 Dateien). Die `npx`-Alternative wurde getestet und verworfen: Selbstreferenz, wenn der cwd das eigene Paket deklariert (`npx` findet die lokale `package.json`-`bin`-Angabe statt der Registry).
  2. **Manifest bleibt `node`-Form:** `qwen-extension.json` startet `node ${extensionPath}${/}dist${/}index.js` mit `cwd: ${extensionPath}` — offlinefähig, kein Netzwerk beim Start, `${extensionPath}`-Auflösung und CWD korrekt (auch bei Pfaden mit Leerzeichen: Installationsquelle `…\Temp\qwen p301 ext\package` funktionierte).
  3. **Folder-Trust blockt MCP im `-p`-Modus:** Erster Lauf meldete „MCP server(s) failed to start: qwen-dap-mcp", obwohl `qwen mcp list` `Connected` zeigte. Ursache (CLI-Quelltext `chunk-QWR7PFJQ.js`/`session-5HTMT3UM.js`): bei `security.folderTrust.enabled: true` ohne Eintrag in `trustedFolders.json` wird die MCP-Verbindung übersprungen („workspace folder is not trusted") → Status ≠ `connected` → Fehlerliste. Fix: `trustedFolders.json` im isolierten Profil mit dem Arbeitsordner. Danach startete der Server.
  4. **check:pack-Anpassung:** `scripts/check-package-tarball.mjs` akzeptiert jetzt die drei Bundled-Dependency-Bäume (Whitelist statt `node_modules/`-Verbot), verlangt deren `package.json` im Archiv und überspringt die Source-Map-Staleness-Prüfung für Upstream-`.js`-Dateien (diese referenzieren `.map`-Dateien, die sie nicht shippen).
- **E2E-Nachweise (isoliertes Profil, echte CLI):**
  - `qwen extensions install <entpacktes Tarball-Verzeichnis>` → recognition: Skill `native-runtime-debug` + MCP-Server `qwen-dap-mcp` (die CLI erwartet ein **Verzeichnis**, nicht die `.tgz`-Datei).
  - `qwen mcp list` → `✓ qwen-dap-mcp … (stdio) - Connected`.
  - Direkter Handshake-Probe: `initialize` 141 ms, `tools/list` 168 ms, 18 Tools (Toolset `agent`).
  - `-p`-Modus nach Trust-Fix: Modell ruft `debug_status` via echtem MCP-Client auf → strukturierte Antwort (Toolset `agent`, Profil `local-debug`, `adapterRunning: false`, keine Session) — DoD erfüllt, zweimal bestätigt (vor und nach Neuinstallation).
  - **Entfernung:** `qwen extensions uninstall` → Liste leer. **Upgrade/Neuinstallation:** erneute Installation aus dem Pfad mit Leerzeichen → erfolgreich. **Restart:** frischer `-p`-Prozess lädt Skill + Server.
  - **Installationsformen:** lokale Tarball-Form ✓ (Bundled-Deps); `github-release`-Form (`spk-c/Qwen-dap-mcp`, Tag v0.19.4) und npm-Registry-Form (`@slp-dev1/qwen-dap-mcp`) installieren erfolgreich, scheitern aber zur Laufzeit am **veröffentlichten** 0.19.4-Tarball ohne `node_modules` (`ERR_MODULE_NOT_FOUND`) — ab dem v0.20.0-Release (mit `bundledDependencies`) funktionieren beide Formen.
  - **Keine globale Verschmutzung:** globale `settings.json` unverändert (mtime 2026-12-06), globales `extensions/`-Verzeichnis ohne `qwen-dap-mcp`, `trustedFolders.json` nur im isolierten Profil.
- **CLI-Fallen (dokumentiert):** `QWEN_HOME` isoliert (nicht `QWEN_DIR`); `set VAR=wert &&` in cmd hängt ein Leerzeichen an den Wert; Debug-Log nur mit `--debug` (der Hinweistext „QWEN_CODE_DEBUG=1" ist irreführend — die CLI prüft `DEBUG`/`DEBUG_MODE`); interaktive Installation braucht `echo Y|`-Pipe.
- **Betroffene Dateien:** `package.json` (`bundledDependencies`), `scripts/check-package-tarball.mjs` (Bundled-Regeln), `qwen-extension.json` (netto unverändert — `npx`-Variante zwischenzeitlich probiert und zurückgenommen)
- **Commit:** `b7e4f11` `feat(extension): bundle runtime deps so the qwen extension starts without npm install`
- **Testkommando/Ergebnis:** `npm run check` → **376 Tests, 367 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 42 Links OK; check:package v0.19.4, 52 Module; `npm run check:pack` → **1111 Archivdateien verifiziert**, Manifest und Executable OK. E2E: siehe Nachweise oben (isoliertes Profil, echte CLI 0.29.6, Node 26.12.1).
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Tarball-Wachstum auf 3,2 MB (Bundled-Deps) — für eine Extension akzeptabel, da die CLI kein `npm install` nachholt. Die beiden veröffentlichten Installationsformen (npm-Registry, GitHub-Release) brauchen das v0.20.0-Release-Artefakt mit Bundled-Deps; bis dahin ist die lokale Tarball-Form die funktionierende Route.

---

### P3.02 — Skill native-runtime-debug optimieren

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** klare Auswahl der 18 Agent-Tools, kurze decision trees Crash/Hang/Dump/Compare/Writer, strukturierte Evidenz vor Änderung, Stop-Gründe/Timeouts, kleinster Fix und Repro. Keine Annahmen über Debugger-Installation. DoD: Skill-Links/Toolnamen entsprechen tatsächlichem tools/list; keine unnötigen Token-Blöcke.
- **Befund (Alt-Zustand, gemessen):** SKILL.md referenzierte 46 `debug_*`-Namen, davon **30 außerhalb des Default-Agent-Tiers** ohne Tier-Kennzeichnung (13 nur `forensics`, 17 nur `full`) — ein Agent im Default-Toolset hätte 30 nicht existente Tools angerufen. Zusätzlich: `docs/advanced-runtime-debugging.md` als Doku-Link existierte nicht (tatsächliche Datei: `docs/runtime-debugging-v2.md`); die beiden Agent-Tools `debug_status` und `debug_open_dump` kamen gar nicht vor; die Dump-Inspect-Liste und der Raw/Live-Fallback nutzten durchgehend Full-Tier-Tools (`debug_threads`, `debug_stack`, `debug_codelldb_info`, `debug_start_codelldb`, …) ohne Kennzeichnung; Länge 23.748 Zeichen bei mehrfacher Wiederholung derselben Crash-Workflow-Erklärungen.
- **Fix:** SKILL.md neu strukturiert (9.981 Bytes, −58 %): (1) Tool-selection-Tabelle mit allen 18 Agent-Tools und je Ein-Zeilen-Zweck + exakten Mode-Enums aus den echten Input-Schemas (`debug_this_crash`: `current|live|codelldb|lldb-dap|gdb|dump`, `debug_this_hang`: `current|live|codelldb|lldb-dap|gdb`); (2) fünf kurze Decision Trees (Crash/Hang/Dump/Compare/Writer); (3) Forensics- und Full-Tier explizit als solche gelistet; (4) Abschnitte „Evidence before change" (Stop-Gründe/Timeouts, kleinster Fix am frühesten source-bestätigten Producer, Repro nur mit sauberem Terminal-Exit, `verificationQuality` extern-unbestätigt) und „Interpretation rules" (Poison-Werte, Operand-Regel, faultLocation vs projectFrame, first-chance, Windows-DebugBreak, Autonomous-States, Rollback-Policy) kompakt erhalten; (5) Doku-Links auf tatsächlich existierende Dateien korrigiert und explizit als Repo-Doku (nicht im npm-Paket) gekennzeichnet. Keine Annahme eines installierten Debuggers — Adapter-Discovery als erster Schritt, unsupported capabilities werden gemeldet.
- **Neuer Gate-Test (`test/skill-tool-consistency.test.mjs`, 5 Tests):**
  1. Alle im Skill genannten `debug_*`-Namen sind im echten Full-Toolset registriert (Subprozess `tools/list`).
  2. Alle 18 Agent-Tools kommen vor; Agent-Toolset hat exakt 18 Namen; Tool-Selection-Section + Tier-Kennzeichnungen vorhanden.
  3. Der Skill listet die vollständige Forensics-Tier (alle 13 über Agent hinaus).
  4. Alle `docs/*.md`-Links des Skills existieren im Repo.
  5. Default-Toolset (ohne Env-Overrides, Profil-Env gelöscht) exponiert exakt die 18 Agent-Tools.
- **Betroffene Dateien:** `skills/native-runtime-debug/SKILL.md` (Neufassung), neu `test/skill-tool-consistency.test.mjs`
- **Commit:** `ba897bd` `docs(skill): restructure native-runtime-debug around the real 18-tool agent surface`
- **Testkommando/Ergebnis:** `node --test test/skill-tool-consistency.test.mjs` → **5/5 pass** (nach Pfad-Korrektur im Test: `dirname(fileURLToPath(new URL('../',…)))` schnitt das Repo-Root wegen Trailing-Separator ab); `npm run check` → **381 Tests, 372 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 42 Links OK; check:package v0.19.4, 52 Module.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** keine; die Tool-Namen sind jetzt durch den Konsistenz-Test an `src/toolset.js` und das echte `tools/list` verankert — künftige Toolset-Änderungen brechen den Test, bis Skill und Tier-Listen nachgezogen werden.

---

### P3.03 — Agent-Toolset und MCP-Schema

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** 18 Default-Tools erhalten, forensics/full exakt inventarisieren, keine doppelten Namen, präzise Zod-Schemas/Descriptions/annotations, konsistente Errors und kompatible strukturierte Resultate. Tests für initialize, tools/list, tools/call, falsche Parameter, unbekannte Tools, Cancel und Shutdown. DoD: bestehende Clients weiterhin kompatibel.
- **Inventur (verifiziert):** full = **68** Tools (keine doppelten Namen), forensics = **31** (18 Agent + 13), agent = **18** (unverändert). Alle 68 haben Description; **66 von 68** nehmen an der sessionId-Routing teil (`debug_sessions` owns sein eigenes `sessionId`-Feld, `debug_compare_runs` owns zwei unabhängige Session-IDs).
- **Befunde und Fixes:**
  1. **BUG (kritisch): `debug_status` und `debug_threads` hatten kein `inputSchema`.** Der SDK-Executor (`createToolExecutor`) ruft Handler ohne `inputSchema` nur mit `(ctx)` statt `(args, ctx)` auf — das von `routeSessionToolRegistrar` injizierte `sessionId` wurde damit **stille verworfen**; beide Tools trafen immer die Default-Session. Empirisch: `executor({sessionId:'probe-a'})` → `adapterRunning: true` (Default-Session), korrekt geroutet → `false` (Probe-Session). Fix: explizites `inputSchema: z.object({})` bei beiden Tools (mit Quellkommentar); `sessionId` wird jetzt advertised und geroutet.
  2. **BUG: MCP-Cancel war nicht in den DAP-Operation-Kontext verdrahtet.** `notifications/cancelled` bremsste den SDK-Request-Controller ab (Antwort verworfen), laufende DAP-Requests liefen aber bis zu `requestTimeoutMs` weiter. Fix: `routeSessionToolRegistrar` wickelt jeden `debug_*`-Handler in `runWithDapOperationContext({label: 'mcp:<name>', signal: ctx.mcpReq.signal})` — Cancel bricht jetzt pending DAP-Requests/Event-Waits ab (`cancelled by mcp:<tool>`), vorab abgebrochene Requests scheitern sofort. `debug_sessions`/`debug_compare_runs` behalten ihren Argument-Vertrag (sessionId gehört zum Tool bzw. zu zwei Sessions), erhalten aber ebenfalls die Operation-Kontext-Wiring.
  3. **Observability: Session-ID war im Status-Output unsichtbar.** `DapSession` bekam ein optionales `sessionId`-Feld (von `DapSessionRegistry` bei Konstruktion/Create gesetzt), inclusiver `snapshot()` — additiv und catchall-kompatibel; `debug_status` beweist damit, welche Session ein gerouteter Call erreicht hat.
  4. `debug_compare_runs` war das einzige Tool ohne `title` → `title: 'Compare Runtime Evidence'` ergänzt.
  5. Descriptions präzisiert: `debug_threads` (Thread-IDs ernähren stack/pause/continue/step), `debug_stack` (Frame-IDs ernähren scopes/variables/evaluate/Disassembly), `debug_events` (stopped/continued/output/exited/terminated-Progress).
- **Neue Fixture:** `fixtures/fake-dap-adapter-pending-threads.mjs` — deterministischer Adapter, dessen `threads`-Request nie antwortet (Cancel-Test gegen einen echt pending DAP-Request).
- **Neue Testsuite `test/mcp-protocol-regression.test.mjs` (5 Tests):**
  1. sessionId-Routing von `debug_status`/`debug_threads` über den echten SDK-Executor (in-process): Probe-Session ohne Adapter vs. Default-Session mit Adapter; Status exponiert die geroutete `sessionId`.
  2. Cancel-Wiring: vorab abgebrochenes Signal → Rejection `/cancelled/i`; Mid-Call-Abort (250 ms) gegen pending `threads` → errorResult `/cancelled/i` deutlich unter dem 2000-ms-Request-Timeout.
  3. Protokoll-Fehler: Schema-Verstoß (`limit: 0`) → Tool-Error-Result „Input validation error"; unbekanntes Tool → JSON-RPC-InvalidParams „not found"; Server bleibt gesund.
  4. Wire-Cancel: `debug_snapshot` + `notifications/cancelled` → keine Antwort für die ID, `debug_status` weiterhin gesund, stdin-EOF → Exit 0.
  5. Inventur: 68 eindeutige Tools, alle mit title+description+object-`inputSchema`; 66 advertising `sessionId` (alle gerouteten Tools inkl. `debug_status`/`debug_threads`).
- **Rote Phase:** 4/5 Tests scheiterten vor dem Fix (Routing `true !== false`; fehlende Rejection; Wire-Test brauchte Full-Tier für `debug_start`/`debug_events` — im Test korrigiert; `debug_compare_runs` ohne title). Nach Fix+Build 5/5 grün. Zwei Test-Korrekturen während Rot: Invalid-Params rendert als Tool-Error-Result (nicht als JSON-RPC-Fehler) — Assertion korrigiert; unhandled Rejection des cancelten Snapshot-Promise — Catch ergänzt.
- **Betroffene Dateien:** `src/tools/register-debug-tools.ts`, `src/tools/session-routing.ts`, `src/tools/register-differential-tools.ts`, `src/dap/session.ts`, `src/dap/session-registry.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), neu `fixtures/fake-dap-adapter-pending-threads.mjs`, neu `test/mcp-protocol-regression.test.mjs`
- **Commit:** `4f7a1e0` `fix(tools): route debug_status/debug_threads by sessionId and wire MCP cancellation into DAP operations`
- **Testkommando/Ergebnis:** `node --test test/mcp-protocol-regression.test.mjs` → rot 1/5 pass, nach Fix+Build **5/5 pass**; `npm run check` → **386 Tests, 377 pass, 0 fail, 9 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 42 Links OK; check:package v0.19.4, 52 Module.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** `sessionId` im Status ist additiv (optionales Feld) — strikte Snapshot-Konsumenten bleiben unaffected (catchall-Schemas). Omit-Verhalten unverändert: ohne `sessionId` wird die Default-Session benutzt (Abwärtskompatibilität). `debug_compare_runs`/`debug_sessions` behalten ihren Original-Argument-Vertrag; nur das Operation-Kontext-Wiring (Cancel-Propagation) kam dazu.

---

### P3.04 — Fehlerdiagnosen und Auto-Discovery

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** Adapter-/Symbol-Doctor, PATH und explizite Adapterpfade; actionable Errors für fehlende Adapter, unsupported capabilities, keine Symbole, falsche Architektur, Timeout und Policy denied. Nur autorisierte Tool-Suche; keine automatische Installation oder Netzverbindung. DoD: Fixture-Tests plus lokaler Smoke-Test.
- **Abdeckungs-Audit (bestehende Kategorien verifiziert):**
  - *fehlende Adapter:* `DapError` mit vollständiger `Searched:`-Liste (CodeLLDB/lldb-dap/GDB) — abgedeckt durch `adapter-config-regression.test.mjs` (F-33, fail-closed GDB).
  - *unsupported capabilities:* „does not advertise X required for Y" statt falschem Erfolg — `adapter-capabilities-regression.test.mjs`.
  - *keine Symbole:* `symbolMismatchSummary` status `missing-or-incomplete`/`mismatch` — `symbol-doctor-regression.test.mjs`.
  - *Timeout:* `DapTimeoutError` „Timed out waiting for <op> after <ms> ms" — `adapter-failure-stress.test.mjs`.
  - *Policy denied:* „blocked by policy: <reason>" + fail-closed bei Policy-Fehler — `policy-matrix`/`policy-integration`/`safety-regression`.
  - *falsche Architektur (Versionen):* GDB < 14 und CodeLLDB < 1.11.0 werden abgelehnt — abgedeckt.
  - *falsche Architektur (Binärformat):* **Lücke** — Spawn-Fehler liefen als rohe `ErrnoException` durch (siehe Befund 1).
  - Auto-Discovery nutzt ausschließlich lokale Suche (`where.exe`/`which`, Verzeichnis-Roots, Env-Pfade, `xcrun`); keine Installation, kein Netzwerk — verifiziert an allen drei Discovery-Funktionen.
- **Befunde und Fixes:**
  1. **BUG: Spawn-Fehler sickerten als rohe `ErrnoException` durch statt als actionabler `DapError`.** Windows: `spawn()` wirft bei Nicht-PE-Datei/falscher Architektur **synchron** `EFTYPE` (empirisch: `Error: spawn EFTYPE` aus `ChildProcess.spawn`), POSIX meldet `ENOEXEC`/`EACCES` asynchron; beide Pfade lieferten nur die rohe errno-Meldung ohne Hinweis. Fix: neues `spawnFailureHint()` in `src/dap/errors.ts` (ENOENT → adapterPath/InstallationHinweis; EACCES/EPERM → Berechtigungshinweis; ENOEXEC/EFTYPE → Architekturhinweis „x64 vs ARM64"); `src/dap/connection.ts` fängt den synchronen Spawn-Throw ab und hängt den Hinweis an beide Fehlerpfade (`start()`-Reject und `onError`); `src/adapters/rr-replay.ts` identisch behandelt.
  2. **BUG: CodeLLDBs „Searched:"-Liste ließ vorhandene, aber leere/inkompatible Extension-Roots weg.** Empirisch auf dieser Maschine: `C:\Users\SPK\.vscode\extensions` existierte, wurde geprüft, tauchte aber nicht in der Fehlermeldung auf — die Diagnose listete weniger Verzeichnisse als tatsächlich untersucht wurden. Fix: `findExtensionAdapter` pushed den Root, wenn er geprüft wurde aber keinen kompatiblen Adapter lieferte. Smoke-Test bestätigt: Liste enthält jetzt alle fünf Extension-Roots plus PATH-Kandidaten.
- **Neue Testsuite `test/adapter-spawn-error-regression.test.mjs` (3 Tests):**
  1. Fehlender Adapter-Command → `DapError` `/Failed to start DAP adapter/` + ENOENT-Hinweis; danach startet ein gesunder Adapter auf derselben Connection (kein Leak/Block).
  2. Nicht-Programmbares (Textdatei als Command) → `DapError` + `/not a valid executable|wrong architecture/` (Windows EFTYPE, POSIX ENOEXEC).
  3. Datei ohne Execute-Bit → `DapError` + `/not executable|permission/` (nur POSIX; auf win32 skipped, durch CI-Ubuntu abgedeckt).
  plus neuer Test in `adapter-config-regression.test.mjs`: vorhandener leerer Extension-Root muss in der `Searched:`-Liste erscheinen.
- **Rote Phase:** 2 rote Zustände bestätigt (`EFTYPE` als rohes Error statt DapError; leere `Searched:`-Liste), nach Fix+Build grün.
- **Lokaler Smoke-Test (DoD):** `debug_adapter_doctor` `mode=all` gegen die echte Maschine (Subprozess `src/index.js`, Toolset full, HOL Guard aus): `isError=false`; **lldb-dap via PATH gefunden** (`C:\Program Files\LLVM\bin\lldb-dap.exe`); CodeLLDB/GDB als fehlend mit actionable Fehlermeldungen inkl. vollständiger `Searched:`-Liste (nach Fix inkl. `.vscode\extensions`); rr korrekt als Linux-only gemeldet; Security-Profil-Snapshot (local-debug + Overrides) korrekt.
- **Betroffene Dateien:** `src/dap/errors.ts`, `src/dap/connection.ts`, `src/adapters/rr-replay.ts`, `src/adapters/codelldb.ts` (+ generierte Spiegel `src/*.js`, `dist/*.js`), neu `test/adapter-spawn-error-regression.test.mjs`, `test/adapter-config-regression.test.mjs`, `roadmap.md`
- **Commit:** `dd925c9` `fix(dap): surface actionable spawn diagnostics and complete CodeLLDB searched paths`
- **Testkommando/Ergebnis:** `node --test test/adapter-spawn-error-regression.test.mjs test/adapter-config-regression.test.mjs` → rot (2 Fehler) → nach Fix+Build **alle grün**; `npm run check` → **390 Tests, 380 pass, 0 fail, 10 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 42 Links OK; check:package v0.19.4, 52 Module.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** EACCES-Pfad nur unter POSIX getestet (CI-Ubuntu-Job deckt ihn ab); Windows-EFTYPE-Pfad lokal verifiziert. `spawnFailureHint` ist rein additiv (neue Export-Funktion, keine API-Änderung). CodeLLDB-`searched`-Liste ist additiv länger geworden — keine Schema-Abhängigkeit.

---

### P3.05 — Qwen-Modell-gesteuerter Offline-/Local-E2E

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** Mit freigegebenem lokalem Qwen-Endpunkt und isolierter CLI-Konfiguration eine eigene C++-Crash-Fixture diagnostizieren lassen. Keine Zugangsdaten, keine fremden Prozesse, keine kostenpflichtige API. Strukturierten Tooltrace prüfen: tatsächlicher Aufruf, Erfolg, Diagnose; Prosa allein zählt nicht. Offline-Trace-Verifier separat grün. Falls lokale Inferenz nicht verfügbar: BLOCKED, nicht simuliert.
- **Umsetzung:**
  - *Fixture:* `integration/fixture/native-debug.cpp` (bereits getrackt) — `crash_marker()` mit Null-Pointer-Dereferenz; kompiliert mit MSVC `/Zi /Od /EHsc` nach `integration/bin/native-debug.exe` (gitignored, über `NATIVE_DAP_BINARY` überschreibbar).
  - *Trace-Verifier (`integration/mcp-e2e-trace.mjs`):* `eventsFrom()` parst jetzt zusätzlich zu JSONL auch das einzelne JSON-Array von Qwen `--output-format json`; neu `verifiedQwenMcpInvocation()` — akzeptiert direkte MCP-Namen (`mcp__qwen-dap-mcp__<tool>`) und die deferred `tool_call`-Bridge (`name='tool_call'`, `input.name=<mcp-name>`), Erfolg nur bei nicht-fehlerhaftem `tool_result` mit passender ID; neu `verifiedCrashDiagnosis()` — verlangt `crash_marker` **und** strukturiertes `faultLocation` im erfolgreichen Resultat, Prosa allein genügt nicht.
  - *Runner (`integration/local-model-e2e.mjs`, neu):* Opt-in-Skript, Exit-Codes 0=verifiziert / 2=BLOCKED / 1=fehlgeschlagen. Preconditions in Reihenfolge: `dist/index.js`, kompilierte Fixture, auflösbarer Qwen-CLI-Einstiegspunkt, erreichbarer Endpunkt (`QWEN_LOCAL_E2E_ENDPOINT`, default `http://127.0.0.1:8080/v1`; Modell `QWEN_LOCAL_E2E_MODEL`, default `qwen4-35b-a3b`). Isolierte MCP-Konfiguration im Temp-Verzeichnis (Toolset `agent`, HOL Guard aus), Qwen headless mit `--safe-mode` und OpenAI-Auth gegen den lokalen Endpunkt — keine Zugangsdaten, keine paid-API.
  - *Windows-Falle (behoben):* Node ≥ 20.12 verwirft `spawn()` von `.cmd`/`.bat`-Shims ohne Shell mit `EINVAL`. `resolveQwenEntry()` ermittelt `cli-entry.js` direkt (npm-Prefix-Kandidat, `where.exe qwen.cmd`-Ableitung, POSIX-`which`+realpath, Override `QWEN_CLI_PATH`) und startet über `process.execPath` — deterministisch, ohne Shell-Escaping-Fallen.
- **Tests (3 neu in `test/authenticated-client-trace.test.mjs`, Suite jetzt 7 Tests):**
  1. JSON-Arrary-Parsing: einzelne Qwen-JSON-Zeile wird in flache Events zerlegt.
  2. Qwen-MCP-Verifikation: direkt + Bridge zählen; Default-Tool darf anderen Aufruf nicht matchen; `tool_use` ohne Resultat ist kein Beweis; Fehler-Resultat zählt nicht; Prosa zählt nie.
  3. Crash-Diagnose-Evidenz: strukturierter `faultLocation` nötig; Prosa-Only-Resultat abgelehnt; falsches Tool abgelehnt; Fehler-Resultat abgelehnt.
- **E2E-Lauf (echt, lokal):** Modell rief `debug_this_crash(mode='lldb-dap', program=native-debug.exe, args=['crash'])` über die `tool_call`-Bridge auf; strukturiertes Resultat mit `crash_marker`/`faultLocation`-Evidenz; Skript-Exit 0: „crash diagnosis verified via structured MCP tool trace“.
- **Betroffene Dateien:** `integration/mcp-e2e-trace.mjs`, `test/authenticated-client-trace.test.mjs`, neu `integration/local-model-e2e.mjs`, `roadmap.md`
- **Commit:** `a7606e6` `test(integration): add opt-in local model E2E with structured Qwen trace verification`
- **Testkommando/Ergebnis:** `node --test test/authenticated-client-trace.test.mjs` → **7/7 pass**; `node integration/local-model-e2e.mjs` → **Exit 0** (verifiziert); `npm run check` → **393 Tests, 383 pass, 0 fail, 10 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 42 Links OK; check:package v0.19.4, 52 Module
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Der E2E-Lauf ist bewusst Opt-in und nicht Teil von CI (Endpunkt ist maschinenspezifisch; ohne ihn BLOCKED-Exit 2 statt Simulation). Die deferred `tool_call`-Bridge ist Qwen-CLI-Verhalten; der Verifier akzeptiert beide Darstellungsformen.

---

### P3.06 — Multi-Client-Kompatibilität

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** `test:clients` und `client-cli.yml` prüfen; echte CLI-Registrierung/Handshake vs. Mock-Identitäten klar unterscheiden; Qwen Code, Claude Code, Codex CLI, Gemini CLI; Cursor/VS-Code-Konfigurationen gegen Beispiele validieren (echte Ausführung nur falls verfügbar); Versionen und Unterstützungsgrad dokumentieren.
- **Bestehende Verifikation (confirmed):**
  - `npm run test:clients` → **6/6 pass**: drei Beispiel-Formatprüfungen (`claude-code.mcp.json` stdio, `codex.config.toml` command/args, Gemini/Cursor `mcpServers` + VS Code `servers`) und drei echte stdio-initialize/tools-list-Handshakes mit synthetischen Identitäten (claude-code, codex-cli, gemini-cli).
  - `client-cli.yml` (ubuntu-24.04, Node 24): echte gepinnte CLIs `@anthropic-ai/claude-code@2.1.316` und `@openai/codex@0.166.0`; `claude mcp add/list` muss `Connected` ausgeben; `codex mcp add/get/list`; keine Zugangsdaten, keine Inferenz.
  - Unterteilung jetzt explizit dokumentiert: Identitäts-Smoke (nur Protokoll-Ebene) vs. echte CLI-Registrierung (echte Executables).
- **Echte lokale Läufe (win32, 2026-12-08, isolierte Config-Verzeichnisse, Nutzerkonfiguration unangetastet):**
  - *Claude Code 2.1.247:* `claude mcp add` (isoliertes `CLAUDE_CONFIG_DIR`) → `claude mcp list` → **`✔ Connected`**.
  - *Codex CLI 0.174.0:* `codex mcp add` (isoliertes `CODEX_HOME`, Verzeichnis muss vorher existieren) → `codex mcp list` → Status **`enabled`** (Codex verbindet on demand, nicht im `list`-Pfad).
  - *Qwen Code 0.29.6:* `qwen mcp add … -s project -t stdio` in temporärem cwd → `.qwen/settings.json` korrekt geschrieben (command/args verifiziert); `qwen mcp approve` → „No approval-requiring MCP servers found“ (registriert, keine Freigabe nötig). CLI-Qurks bei 0.29.6: `qwen mcp list` zeigt nur user-scope-Server; `qwen mcp reconnect <name>` verwirft sein eigenes Positional-Argument (yargs mutually-exclusive-Fehler). Echte Qwen-E2E-Nachweise stammen aus P3.01 (Extension) und P3.05 (headless `--mcp-config` + lokales Modell).
  - *Gemini CLI / Cursor / VS Code:* lokal nicht installiert → keine echte Ausführung; Beispielkonfigurationen durch `test:clients` validiert.
- **Änderungen:** `docs/clients/other-clients.md` (neuer Abschnitt „Verified client versions and support levels“ mit Zwei-Ebenen-Unterscheidung + Versionstabelle), `README.md` (ein Satz + GitHub-Link zur Tabelle), `roadmap.md` (Checkbox).
- **Commit:** `f6aa7bf` `docs(clients): record verified client versions and support levels`
- **Testkommando/Ergebnis:** `npm run test:clients` → **6/6 pass**; `npm run check:docs` → **43 Links OK**; echte CLI-Registrierungen wie oben (Exit 0 jeweils); temporäre Config-Verzeichnisse anschließend entfernt.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Kein Gemini-/Cursor-/VS-Code-Echtlauf-Beleg auf dieser Maschine (CI pinnt ebenfalls nur claude/codex) — supporting Level entsprechend dokumentiert. Qwen-0.29.6-CLI-Qurks sind Client-Verhalten, kein Server-Fix nötig; die Registrierung selbst ist über die Settings-Datei eindeutig belegt.

---

### P3.07 — Issue #68: authentifizierte Modell-E2E

- **Status:** abgeschlossen offline; Paid-Lauf deferred (2026-12-08)
- **Auftrag (roadmap.md):** Bestehenden Trace-Verifier, Preflight `scripts/check-auth-e2e-cli-flags.mjs` und Workflow `authenticated-client-e2e.yml` prüfen, offline testen. Paid Claude/Codex nur bei expliziter Freigabe. DoD: Offline-Nachweis + bei Freigabe echte Workflow-URL; andernfalls offen/deferred, Issue nicht fälschlich schließen.
- **Geprüfte Bausteine:**
  - *Trace-Verifier:* `verifiedClaudeInvocation`/`verifiedCodexInvocation` in `integration/mcp-e2e-trace.mjs` — strukturierte Tool-Events mit Erfolgsgarantie; abgedeckt durch `test/authenticated-client-trace.test.mjs` (7/7 grün, inkl. P3.05-Erweiterungen).
  - *Preflight:* `scripts/check-auth-e2e-cli-flags.mjs` prüft die CLI-Flags des gepinnten Claude/Codex ohne Inferenz (`--mcp-config`, `--strict-mcp-config`, `--allowedTools`, `--tools`, `--output-format`, `--verbose` bzw. `--json`, `--ephemeral`, `--sandbox`, `--skip-git-repo-check`).
  - *Workflow:* `authenticated-client-e2e.yml` — manuell (`workflow_dispatch`), explizites Approval-Typen `APPROVE_PAID_MCP_E2E`, Environment `paid-ai-e2e`, Secrets `ANTHROPIC_API_KEY`/`OPENAI_API_KEY`, Runner `integration/authenticated-model-e2e.mjs` (bounded, read-only, ein Request pro Client, Transkripte werden bewusst nicht geloggt).
- **Befund (Windows, behoben):** Preflight scheiterte lokal mit `codex exec --help help is unavailable` — `where.exe codex` liefert zuerst den extensionless POSIX-Shim (ENOENT beim direkten Spawn), und `.cmd`-Shims sind unter Node ≥ 20.12 ohne Shell nicht spawnbar (EINVAL). Fix in beiden Skripts (`scripts/check-auth-e2e-cli-flags.mjs`, `integration/authenticated-model-e2e.mjs`): `resolveSpawn()` liest den `.cmd`-Shim, extrahiert seinen `node_modules\…\*.js`-Einstieg und startet über `process.execPath`; cmd.exe-Retry als Safety-Net. Danach Preflight grün für Claude Code 2.1.247 (`claude.exe` nativ) und Codex CLI 0.174.0 (`codex.js` via node), ohne DEP0190-Warnung. `codex.js --version` direkt via node zusätzlich verifiziert.
- **Issue #68:** bleibt **OPEN** (state verifiziert via `gh issue view 68`) — Coverage-Anteil (P3.15) noch offen, Paid-Lauf deferred. Nicht fälschlich geschlossen.
- **Paid-Lauf:** ohne explizite Freigabe in dieser Session nicht ausgeführt → `authenticated-client-e2e.yml` bleibt manueller Workflow; Offline-Nachweis steht.
- **Betroffene Dateien:** `scripts/check-auth-e2e-cli-flags.mjs`, `integration/authenticated-model-e2e.mjs`, `roadmap.md`
- **Commit:** `66e0e96` `fix(e2e): launch Windows npm CLI shims through their JS entry points`
- **Testkommando/Ergebnis:** `node scripts/check-auth-e2e-cli-flags.mjs` → beide Clients OK (vorher: codex ENOENT-Fehler); `node --check integration/authenticated-model-e2e.mjs` → OK; `node --test test/authenticated-client-trace.test.mjs` → 7/7; `npm run check` → **393 Tests, 383 pass, 0 fail, 10 skip**, Exit 0; Build 52 Module; strict-Budget 0; check:docs 43 Links; check:package v0.19.4.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** Paid-Workflow (claude/codex mit echten Secrets) nur bei Freigabe lauffähig — Struktur und Runner sind offline verifiziert, der authentifizierte Live-Lauf bleibt ausstehend (deferred, dokumentiert).

---

### P3.08 — Windows native E2E

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** CodeLLDB und verfügbare LLVM/GDB-Adapter auf Windows mit eigener kompilierter Fixture: Launch, Breakpoints, Crash, Stack, Locals, Exception, Disconnect, Minidump. Sonderpfade (Leerzeichen, Unicode, Drive, UNC sofern verfügbar). DoD: echte Adapter-/Compiler-Versionen, Logs redigiert, Tests getrennt nach pass/fail/skip.
- **Umgebung (echte Versionen):** lldb-dap LLVM 22.1.8 (`C:\Program Files\LLVM\bin\lldb-dap.exe`, liblldb 22.1.8); MSVC 19.44.35229 x64 (VS 2022 BuildTools, `/Zi /Od /EHsc`); Fixture `integration/fixture/native-debug.cpp` → `integration/bin/native-debug.exe` (gitignored). CodeLLDB und GDB auf dieser Maschine **nicht installiert** → CI-Jobs `native-windows-codelldb` (CodeLLDB v1.12.3, windows-2022) und `native-linux` (gdb/lldb-18) bleiben die CodeLLDB-/GDB-Belege; lokal pass/fail/skip getrennt dokumentiert.
- **Läufe (alle mit `RUN_NATIVE_DEBUGGER_TESTS=1`, Adapter lldb-dap):**
  1. *Lokaler Pfad (Drive C:, `integration\bin\native-debug.exe`):* `node --test integration/native-debug.mjs` → **2/2 pass, 0 fail, 0 skip** — Breakpoint am `NATIVE_BREAKPOINT`-Marker, C++-Locals (`value|observed`), Speichereinsung via `readMemory`, sauberer Normal-Exit (exitCode 0), Crash-Test mit frischem `exception`/`signal`-Stop + `crash_marker`-Frame. Disconnect über `withSession`-Finale abgesichert (`isRunning=false`, `pending=0`).
  2. *Sonderpfad Leerzeichen+Unicode (`%TEMP%\p308\sonder pfad\crash-ünïcode.exe`):* **2/2 pass**.
  3. *Sonderpfad UNC+Leerzeichen+Unicode (`Z:\p308 test\crash-ünïcode.exe`, Share `\\Nas\nas1`):* **2/2 pass** — UNC lokal verfügbar (Y:/NAS2 separiert, nicht genutzt).
  4. *Minidump:* `integration/fixture/windows-minidump.cpp` mit MSVC kompiliert, eigenständig generierter Crash-Dump (`MiniDumpWriteDump`, `MiniDumpWithDataSegs`) → `integration/bin/synthetic-crash.dmp`; `integration/windows-minidump.mjs` → **1/1 pass** — postmortem-Modus, `readOnlyTarget=true`, `crash_marker` im Stack, `continue`/`step` werden als postmortem abgelehnt, sauberer Reset.
- **Teständerung:** `integration/windows-minidump.mjs` adapter-parametrisch (`NATIVE_DAP_DUMP_ADAPTER`, Default `codelldb` — CI-Verhalten unverändert), damit Hosts ohne CodeLLDB denselben echten Dump über den eigenen Adapter prüfen können.
- **Betroffene Dateien:** `integration/windows-minidump.mjs`, `roadmap.md`
- **Commit:** `c635dd7` `test(integration): allow the Windows minidump test to run on non-CodeLLDB hosts`
- **Testkommando/Ergebnis:** siehe Läufe oben (4/4 bzw. 2/2+2/2+2/2+1/1 pass, jeweils 0 fail); `node --check integration/windows-minidump.mjs` OK; `npm run check:package` v0.19.4/52 Module OK; Test-Pfade (`%TEMP%\p308`, `Z:\p308 test`) anschließend entfernt.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** CodeLLDB-spezifisches Verhalten (eigener Dump-Adapter-Pfad `codelldb-dump`, Extension-Discovery) bleibt CI-Beleg (windows-2022-Job); lokal nur lldb-dap verfügbar. GDB-Adapter auf Windows ohne lokalen Beleg (Linux-CI). Logs enthalten nur Pfade/Versionen, keine Secrets.

---

### P3.09 — Linux/macOS native E2E

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** Vorhandene native-debug-, macos-native- und postmortem-Workflows gegen GDB DAP/LLDB DAP/CodeLLDB prüfen; Core-Dump und Debug-Symbole, ASLR, Source Mapping. Linux rr nur wenn unterstützt, mit dokumentiertem Skip auf ungeeignetem Host. DoD: CI oder reale Runner-Nachweise; Windows-Fakes nicht als Linux/macOS-Beleg.
- **Reale Runner-Nachweise (GitHub Actions, letzter gemeinsamer Lauf 2026-12-06, sha `4610108`, alle `success`):**
  - `native-debug.yml` (Run 47617568627): `native-linux (gdb)` ✓, `native-linux (lldb-dap)` ✓ (ubuntu-24.04, gdb + lldb-18/clang-18, echte kompilierte Fixture, `RUN_NATIVE_DEBUGGER_TESTS=1`), `native-windows-codelldb` ✓ (windows-2022, CodeLLDB v1.12.3 offizielles Release-VSIX, MSVC `/Zi /Od /EHsc`).
  - `postmortem.yml` (Run 47617568643): `core-linux (gdb)` ✓, `core-linux (lldb-dap)` ✓, `current-gdb-core` ✓ (ubuntu-26.04, aktueller GDB), `fedora-gdb18-core` ✓ (Fedora 44 Docker, GDB 18 — DAP `coreFile` seit 18.1) — alle mit echtem `generate-core-file`-Crash-Core und Inspect-Only-Prüfung.
  - `macos-native.yml` (Run 47617568684): `macos` ✓ (macos-15, Apple `lldb-dap` via `xcrun`, `npm run check` + `check:pack` + `git diff --exit-code -- dist src` als Teil des Jobs).
  - `windows-minidump.yml` (Run 47617568654): `windows-minidump` ✓ (echter Minidump, CodeLLDB).
  - Core-Dump + Debug-Symbole: alle Linux/macOS-Jobs kompilieren mit `-g -O0 -fno-omit-frame-pointer`; der Core wird per `gdb --batch generate-core-file` aus dem Own-Fixture erzeugt (keine künstlichen Dumys); Windows uses MSVC `/Zi` + PDB nebeneinander (P3.08 + `windows-minidump.yml`).
- **ASLR / Source Mapping / coreFile (Unit-Verankerung, grep-Belege):**
  - ASLR: `intelligent-diagnosis-regression.test.mjs:159` („F-16: ASLR-style 64-bit addresses keep span matching exact“) und `runtime-diagnostics-regression.test.mjs:19` („semantic comparison ignores ASLR-only pointer changes and normalizes Windows paths“).
  - Source Mapping: `adapter-config-regression.test.mjs:177-184` (LLDB-Postmortem konvertiert `sourceMap` ohne Target-Lauf; fehlende Datei → Fehler), `:264-272` (CodeLLDB-Dump-Config mit sourceMap), `security.test.mjs:11-22` (coreFile/sourceMap-Validierung inkl. Inject-Fälle), `safety-regression.test.mjs:97` (`topFrameSourceMapped`).
  - coreFile: `adapter-config-regression.test.mjs:138-139` (GDB-Core-Config), `gdb-sequencing.test.mjs:30`, `policy-integration.test.mjs:16-20` (coreFile-Policy), plus die echten Core-E2E in `postmortem.yml`.
- **rr (Linux record/replay):**
  - *Befund:* Die CI-Aussage in `docs/adapter-capabilities.md` („postmortem.yml and the Linux workflows exercise the record/replay path“) war ungenau — kein Workflow installierte `rr`; die Record/Replay-Plumbing war nur über Unit-Tests mit owned fake-`rr` (`test/rr-subprocess-regression.test.mjs`: discoverRr/buildRrReplayPlan/recordWithRr/ManagedRrReplay) verankert.
  - *Änderung:* Neuer nativer E2E `integration/rr-native.mjs` (Gate `RUN_RR_TESTS=1`): echtes `rr record` der kompilierten Fixture (normal + `crash`), manageder Loopback-Replay-Endpunkt (`rr replay -s <port>`), GDB-DAP-Attach über `buildGdbDapRemoteAttachConfiguration`, Verifikation Breakpoint/Stack/Locals/Normal-Exit bzw. frischem `exception`/`signal`-Stop mit `crash_marker`-Frame; Cleanup asserted (`isRunning=false`, `pending=0`, Replay-Prozess exited). Hosts ohne `rr` skippen mit dem dokumentierten Discovery-Grund.
  - *CI:* Neuer Job `native-linux-rr` in `native-debug.yml` (ubuntu-24.04, `apt install gdb rr g++` — rr 5.7.0 in noble/universe verifiziert via packages.ubuntu.com); Doku-Abschnitt `rr` in `docs/adapter-capabilities.md` auf die tatsächliche Abdeckung korrigiert.
  - *Lokaler Skip-Beleg (win32):* ohne Env → 3/3 skip; mit `RUN_RR_TESTS=1` → 2/3 skip (dokumentierter Linux-only-Grund) + 1 pass (Skip-Grund-Test). Der echte rr-Lauf ist CI-Beleg (kein Linux-Runner auf dieser Maschine; Kali-VM nicht erreichbar).
- **Betroffene Dateien:** neu `integration/rr-native.mjs`, `.github/workflows/native-debug.yml` (Job `native-linux-rr`), `docs/adapter-capabilities.md` (rr-Abschnitt korrigiert), `roadmap.md`
- **Commit:** `8ad8d2b` `test(integration): add native rr record/replay E2E with documented skip`
- **Testkommando/Ergebnis:** `node --test integration/rr-native.mjs` → Skip-Pfade wie oben (0 fail); `npm run check` → **393 Tests, 383 pass, 0 fail, 10 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 43 Links OK; check:package v0.19.4, 52 Module; CI-RUNS wie oben (alle `success`, `gh run list`/`gh run view`-Belege).
- **Exit-Code:** 0
- **Plattform:** win32 (Lokal); Linux/macOS-Nachweise über reale GitHub-Runner
- **Offene Risiken:** Der neue `native-linux-rr`-Job ist beim ersten Branch-Push CI-seitig zu verifizieren (perf_event_open auf GitHub-Runnern ist für rr dokumentiert supportive; Ubuntu-24.04-Paket rr 5.7.0 bestätigt). Reverse-Execution-Vertiefung unter rr (stepBack) bleibt beim GDB-Capability-Gate verankert, nicht separat als rr-E2E getestet.

---

### P3.10 — Remote Debugging / Postmortem

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** `integration/remote-gdb.mjs`, `postmortem.mjs`, `windows-minidump.mjs`: eigene Loopback-Fixtures, Allowlist fail-closed, Disconnect räumt auf, Postmortem verbietet live-mutating operations. Kein externer unautorisierter Host. DoD: positive/negative E2E und klare Capabilities.
- **Befund:** Alle vier DoD-Anforderungen sind bereits implementiert und verankert — keine Source-Änderung nötig; diese Aufgabe ist reine Verifikation mit frischem CI-Beleg.
- **Positive E2E (reale Runner):**
  - `remote-debug.yml` Job `loopback-gdbserver` (ubuntu-24.04, echter gdb + gdbserver, ausschließlich eigene kompilierte Fixture): Run 47617568624 (2026-12-06, sha `4610108`) → **success**. `integration/remote-gdb.mjs`: Loopback-Attach, Breakpoint (`debug_probe`), Stack-Verifikation, Cleanup.
  - `postmortem.yml` (Run 47617568643): `core-linux (gdb)` ✓, `core-linux (lldb-dap)` ✓, `current-gdb-core` ✓, `fedora-gdb18-core` ✓ — echter `generate-core-file`-Core, Inspect-Only-Policy, `crash_marker` im Stack, GDB-18.1-Gate.
  - `windows-minidump.yml` (Run 47617568654) ✓ + lokaler Minidump-Lauf aus P3.08 (1/1 pass).
- **Negative E2E:** `remote-gdb.mjs` Policy-Test (läuft im selben CI-Job): `203.0.113.10` → `/not allowed/`, Port 65536 → `/port/`, target+host gleichzeitig → `/either target or host/`. Postmortem-Negativfälle: `postmortem.mjs` lehnt `continueExecution`/`step` mit `/postmortem/` ab; `windows-minidump.mjs` lehnt Live-Operationen im readOnly-Target ab; GDB < 18 wird vor dem Spawn mit `/GDB 18\+/` abgewiesen (kein Prozess-Start).
- **Allowlist fail-closed (Unit-Belege):** `policy-matrix.test.mjs:178-184` (P1.09: exakte Hosts, nie Suffixe — `evil-debug.internal`/`sub.debug.internal`/`debug.internal.evil` abgelehnt), `safety-regression.test.mjs:12-44` (normalize/loopback/assert/build/parse inkl..Inject-Fälle und Port-Grenzen), `adapter-config-regression.test.mjs:122-130,167` (GDB- und LLDB-Remote-Endpoints), `hol-guard-security-regression.test.mjs:25` (Env-Allowlist). Default ist Loopback-only; kein externer unautorisierter Host in irgendeinem Test oder CI-Job.
- **Disconnect räumt auf:** `remote-gdb.mjs`-Finale (`disconnect(true)`, gdbserver-Stop mit SIGKILL-Fallback, `pending=0`, `isRunning=false`); `native-debug.mjs`/`rr-native.mjs` mit denselben Finalen; P2.07 verankert Detach-vs-Terminate-Weitergabe (`2444e34`).
- **Klare Capabilities:** P2.08-Matrix (`docs/adapter-capabilities.md` + `adapter-capabilities-regression.test.mjs` 4 Tests: Gate-Fehler, readMemory-Positivkontrolle, configurationDone-Fallback, Snapshot-Skips); Postmortem-Evidenz exponiert `mode='postmortem'`, `readOnlyTarget=true`, `isPostmortem()`.
- **Betroffene Dateien:** `ROADMAP-PROGRESS.md`, `roadmap.md` (keine Code-/Teständerung)
- **Commit:** siehe Git-Log (`docs(roadmap): journal the P3.10 remote/postmortem verification`)
- **Testkommando/Ergebnis:** CI-Runs wie oben (`gh run view`-Belege, alle `success`); `npm run check` → **393 Tests, 383 pass, 0 fail, 10 skip**, Exit 0 (frischer Gate-Lauf in P3.09, keine Code-Änderung seither außer Doku).
- **Exit-Code:** 0
- **Plattform:** win32 (Lokal); Remote-/Postmortem-Nachweise über reale GitHub-Runner
- **Offene Risiken:** LLDB-Remote-Verhalten variiert nach LLVM-Version (dokumentiert in `docs/lldb-dap.md`; Unit-Beleg für den validierten Host/Port-Builder, kein LLDB-Remote-E2E in CI — bewusst, da runnerseitig nicht stabil reproduzierbar). GDB-Remote-E2E deckt nur gdbserver-Loopback ab; echte Netzwerk-Hosts bleiben manuell.

---

### P3.11 — Token- und Ausgabe-Budget

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** `src/tools/agent-output.ts`, snapshots, hang/trace/report: deterministische Größenlimits, Priorisierung wichtiger Frames/Threads, Truncation-/Omission-Metadaten, keine stille Entfernung entscheidender Evidenz. Vergleich gleicher Fixtures: JSON-Bytes (optional tatsächliche Modell-Token), Diagnoseerfolg. DoD: bestehende Schemas kompatibel; keine schlechtere Ground-Truth-Qualität.
- **Befund:** Die Budget-Verträge waren implementiert, aber als direkte Regressionstests fehlten: (1) `readMemory`/`disassemble` hatten keine Grenzwert-Tests mit Positivkontrolle (Limits durchlassen Supported-Requests statt alles abzulehnen), (2) der Crash-Report-Tail war nie gegen byte-identische Serialisierung, Stabilität des Fingerprints und Erhalt entscheidender Evidenz innerhalb des Fensters verankert, (3) Fixture-Determinismus über zweiSession-Läufe war nicht bewiesen.
- **Neue Regressionssuite `test/output-budget-regression.test.mjs` (4 Tests, alle pass):**
  1. **readMemory-1-MiB-Grenze:** `count` 0/−8/1.5/1048577 abgelehnt (`/count must be a safe integer between 1 and 1048576/`), Offset-Grenze −2147483648 abgelehnt; Positivkontrolle: `count=1048576` erreicht den Adapter und liefert Daten zurück.
  2. **disassemble-10k-Grenze:** `instructionCount` 0/−1/1.5/10001 abgelehnt (`/instructionCount must be a safe integer between 1 and 10000/`); Positivkontrolle: 10000 Instruktionen passen unverändert durch.
  3. **Fixture-Determinismus:** zwei Läufe derselben Fixture serialisieren byte-identisch (`JSON.stringify`-Gleichheit + `Buffer.byteLength`-Gleichheit) und parsen über `AGENT_OUTPUT_SCHEMAS.debug_snapshot.parse` (Schema-Kompatibilität erhalten).
  4. **Crash-Tail-Grenze + entscheidende Evidenz:** `outputTail` exakt 60 Zeilen (30 stderr + 30 output); älteste erhaltene Zeile `stderr-70`, `stderr-69` am Limit verworfen; die ASan-Zeile innerhalb des Fensters überlebt an Position 29 und hält die Sanitizer-Korrelation (`asan`-Finding) lebendig — keine stille Entfernung entscheidender Evidenz; Fingerprint stabil über identische Inputs; Report serialisiert identisch; die Null-Pointer-Ground-Truth-Fixture liefert weiterhin eine Hypothese (keine schlechtere Ground-Truth-Qualität).
- **Bestehende Anchors (verifiziert, unverändert):** `src/dap/session.ts:29-31` (Bounds 1 MiB / 10k / 200 Levels), `test/transport-abort-regression.test.mjs:102-112` (Event-History cap 200, Reverse-Request-History cap 50), `test/dap-stdio.test.mjs` (Levels 1..200 gültig; 0/−1/1.5/201/1e9 abgelehnt), `src/tools/advanced-runtime.ts:173-175` (Tail-Konstruktion stderr 30 + output 30, cap 60), `src/tools/agent-output.ts:95,196,385` (threadEvidenceTruncation, differentialEvidenceBudget, completeSampleBudget), `test/runtime-workflows-regression.test.mjs:116-118` (F-38-Truncation-Metadaten truncated/totalThreads/capturedThreads).
- **Fixture-Vergleich (roadmap-Kriterien):** JSON-Bytes — byte-identisch über gleiche Fixtures (Test 3); tatsächliche Modell-Token — bewusst nicht gemessen (roadmap: optional; JSON-Bytes sind die deterministische Größenmetrik, kein Tokenizer im Loop); Diagnoseerfolg — Hypothese + Sanitizer-Evidenz bleiben innerhalb des begrenzten Tails erhalten (Test 4); MCP-Aufrufzahl — kein eigener Zähler in `src/` verankert, siehe offene Risiken.
- **Neue Fixture:** `fixtures/fake-dap-adapter-disassemble.mjs` — deterministischer DAP-Adapter mit `supportsReadMemoryRequest` + `supportsDisassembleRequest`; disassemble antwortet mit `instructionCount` nops, readMemory mit deterministischem Payload (Modell nach `fake-dap-adapter-memory.mjs`).
- **Betroffene Dateien:** neu `fixtures/fake-dap-adapter-disassemble.mjs`, neu `test/output-budget-regression.test.mjs`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`test(tools): pin output budget bounds and deterministic evidence bytes`)
- **Testkommando/Ergebnis:** `node --test test/output-budget-regression.test.mjs` → 4/4 pass (erst Rot: Fixture ersetzt stderr-Index 99 durch die ASan-Zeile, daher korrekt `AddressSanitizer` an Position 29 statt `stderr-99` erwartet); `npm run check` → **397 Tests, 387 pass, 0 fail, 10 skip**, Exit 0; Build 52 Module clean; strict-Budget 0 Diagnostics; check:docs 43 Links OK; check:package v0.19.4.
- **Exit-Code:** 0
- **Plattform:** win32
- **Offene Risiken:** MCP-Aufrufzahl ist in `src/` nicht als eigener Zähler verankert (grep: kein `callCount`/`toolCallCount`); die Kriteriumsprüfung erfolgt induktively über die Tool-Registrierungs- und Workflow-Tests. Modell-Token-Budget bleibt ein JSON-Byte-Proxy, solange kein Tokenizer im Repo lebt.

---

### P3.12 — Transport-Benchmark und Profiling

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** `benchmark/dap-transport.mjs` erweitern: Warmup, mindestens 5 Wiederholungen, definierte Lasten/Framegrößen, p50/p95/p99, Throughput, CPU/RSS, Timeout-/Fehlerquote. Baseline-SHA vs RC auf gleichem Host/Node; isolierte Worktrees. Vorschlagsziel: keine >10 % stabile Verschlechterung bei repräsentativer Last ohne Begründung; Gewinne nur gemessen behaupten.
- **Änderungen (`benchmark/dap-transport.mjs` neu, abwärtskompatibel):**
  - Drei definierte Lasten: small 256 B, medium 1024 B (bisherige repräsentative Last), large 16 KiB Payload pro DAP-Output-Frame.
  - Warmup (100 verworfene Frames pro Last, JIT/Buffer anbahnend) + erzwungene Mindest-Wiederholungen (`repeats = max(5, …)`, Standard 5); pro Wiederholung frische `DapConnection`, 1000 Frames.
  - Metriken pro Wiederholung: p50/p95/p99 (ms, 4 Nachkommastellen), frames/s, Payload-MB/s, CPU-ms total/per Frame (`process.cpuUsage`), RSS-Delta + Peak, Fehlerquote (try/catch pro Frame), Timeout-Quote (Frames über 1-ms-Latenzbudget); Aggregat = Median über die 5 Wiederholungen + alle Einzelwerte (maschinenlesbar).
  - CLI: `[iterations] [--repeats N] [--warmup N] [--out report.json] [--baseline report.json] [--fail-on-regression]`; Positionsargument wie bisher (npm-Script unverändert); `git_sha` + Node + Plattform im Report für SHA-Rückverfolgung.
  - `--baseline` vergleicht Median-metriken (p50/p95/p99/frames_per_second/cpu_ms_per_frame) und markiert Verslechterungen >10 % (bzw. Throughput <90 %) als `regressions`; `--fail-on-regression` setzt Exit 1 bei Regressions.
- **Messdurchlauf (gleicher Host win32, Node v26.12.1, 1000 Iterationen × 5 Wiederholungen):**
  - Baseline `c6e4cd5` (main) in isoliertem Worktree `C:\coding\qwen-dap-mcp-baseline-c6e4cd5` (identisches Messskript kopiert — gleiche Methodik, unterschiedlicher Code-Stand), danach Worktree entfernt.
  - RC `942e188` (Branch-HEAD; gemessener Code = `src/dap/connection.js` und weitere `src/`-Module identisch zum Commit, da der Benchmark-Commit nur `benchmark/`+Doku betrifft).
  - Ergebnisse (Mediane): small p50 0.0021 / p95 0.0027 / p99 0.0043 ms, 431 k Frames/s (105 MB/s); medium p50 0.0022 / p95 0.0033 / p99 0.0049 ms, 368 k Frames/s (359 MB/s); large p50 0.0106 / p95 0.0183 / p99 0.0407 ms, 70.9 k Frames/s (1108 MB/s). Fehlerquote und Timeout-Quote 0 in allen 15 Wiederholungen.
  - Vergleich RC/Baseline: `regressions: []` (Exit 0 bei `--fail-on-regression`). Ratios p95: small 0.9643, medium 0.8684, large 0.9196; p99: 0.8958/0.7313/0.8124; Throughput: 1.091/1.0637/1.0631. CPU pro Frame identisch (small/medium unter `process.cpuUsage`-Auflösung, large 0.016 ms in beiden). RSS-Delta large ~16 MB mit Peak bis ~152 MB (GC-Rauschen), small/medium <1 MB.
  - Claim-Disziplin: nur die gemessenen Mediane werden behauptet; Mikrosekunden-Latenzen liegen nahe der `performance.now()`-Auflösung, die p99-Gewinne (0.73–0.81) die Rauschwelle deutlich überschreiten, die p50-Deltas sind im Rauschen.
- **Messdaten (committet, maschinenlesbar):** `benchmark/results/transport-baseline-c6e4cd5.json`, `benchmark/results/transport-rc-942e188.json` (beide 1000×5, inkl. Einzelwerte und Vergleichsabschnitt).
- **Betroffene Dateien:** `benchmark/dap-transport.mjs` (rewrite), neu `benchmark/results/transport-baseline-c6e4cd5.json`, neu `benchmark/results/transport-rc-942e188.json`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`bench(transport): add warmup, repeats, p99, cpu/rss and baseline comparison`)
- **Testkommando/Ergebnis:** `node benchmark/dap-transport.mjs 1000 --baseline … --fail-on-regression` → Exit 0, `regressions: []`; `npm run check` → **397 Tests, 387 pass, 0 fail, 10 skip**, Exit 0 (frischer Gate-Lauf unter P3.11, Benchmark-Änderung ist kein Test-/Src-Pfad und beeinflusst die Gates nicht; `check:package` bestätigt 52 Module).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1 (beide Läufe identischer Host/Node)
- **Offene Risiken:** CPU-Messung unterhalb der 1-ms-Auflösung von `process.cpuUsage` bei kleinen Lasten (Wert 0) — nur als „unter Auflösung" dokumentiert, nicht als 0-Cost-Claim. RSS-Spitzen beim large-Load sind GC-getrieben und streuen zwischen Wiederholungen (6.9–29.2 MB Delta); Median 16.27 MB. CI-seitiger Benchmark-Lauf (andere Hosts) steht aus — Vergleich bleibt hostlokal gültig.

---

### P3.13 — End-to-End Workflow-Benchmark

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** Gleiche Crash/Hang/Dump/Compare-Fixtures für cold/warm start, time-to-first-evidence, Gesamtzeit, Toolcalls, Payload-Größe, Abbrüche, Diagnose-/Repro-Erfolgsquote. Reale Adapter von synthetischen trennen; Modell-Latenz von Bridge-Latenz trennen. DoD: maschinenlesbare Messdaten + kompakte Vorher/Nachher-Tabelle.
- **Änderungen:** Neuer Benchmark `benchmark/workflow-e2e.mjs` — in-process `createServer()` (Toolset `full`, HOL Guard 0), Aufrufe über `server._registeredTools[name].executor` (etabliertes Test-Muster aus `mcp-protocol-regression.test.mjs`). Vier Workflows mit identischen Fixtures:
  - **crash/hang/compare (synthetisch):** deterministischer `fixtures/fake-dap-adapter.mjs`; crash = `debug_start`→`debug_launch`→`debug_this_crash(mode=current)`, Erfolg = `diagnosis` + nichtleerer Stack; hang = `debug_this_hang(mode=current, observeMs=250)`, Erfolg = `diagnosis` + `evidence`; compare = zwei Sessions (`default`+`cmp`) → `debug_compare_runs`, Erfolg = `diff` vorhanden.
  - **dump (real):** `debug_this_crash(mode=dump, dumpAdapter=lldb-dap)` mit echtem `integration/bin/synthetic-crash.dmp` + `windows-minidump.exe` + echtem `lldb-dap.exe`; Erfolg = `readOnlyTarget=true` + `crash_marker` im Stack. Skip mit dokumentiertem Grund, wenn Dateien/Adapter fehlen.
  - **Metriken pro Repeat:** cold = komplette Kette (frischer Server + Adapter-Start + Launch + Workflow + Shutdown), warm = erneuter Evidence-Call in derselben Session; `time_to_first_evidence_ms` = Workflow-Start bis Abschluss des ersten Evidence-Calls; Toolcalls, Payload-Bytes (`structuredContent`/`content`), Fehler + Abbrüche (`/cancel|abort|timeout/i`), Erfolgsquote. Aggregat = Mediane über 3 Repeats + alle Einzelwerte.
  - **Trennungen (DoD):** synthetische vs. reale Adapter als eigenes Feld (`adapter: synthetic|real`) je Workflow; Modell-Latenz separat — im Prozess kein Modell im Loop, alle Werte sind reine Bridge-Latenz (Client-seitige Modell-Latenz über `authenticated-client-e2e.yml`).
  - **CLI:** `[--repeats N] [--out report.json] [--baseline report.json] [--fail-on-regression] [--skip-dump]`; Vergleich markiert Regressions >10 % bei `cold_total_ms_median` gesunkenen Erfolgsquoten.
- **Messdurchlauf (gleicher Host win32, Node v26.12.1, 3 Repeats):** Baseline `c6e4cd5` (main) in isoliertem Worktree (identisches Skript + Dump-Fixtures kopiert, `node_modules` per Junction — gleicher Lockfile-Stand), danach entfernt. RC `0c57f01`.
- **Vorher/Nachher-Tabelle (Mediane, ms; cold = Gesamtkette, warm = Evidence-Call):**

  | Workflow | Adapter | Erfolg | Baseline cold | RC cold | Ratio | Baseline warm | RC warm |
  |---|---|---|---|---|---|---|---|
  | crash | synthetisch | 1.0 / 1.0 | 36.3 | 32.4 | 0.89 | 0.5 | 0.8 |
  | hang | synthetisch | 1.0 / 1.0 | 41.4 | 35.7 | 0.86 | 0.4 | 0.6 |
  | compare | synthetisch | 1.0 / 1.0 | 64.1 | 67.2 | 1.05 | 0.5 | 0.7 |
  | dump | real (lldb-dap) | 1.0 / 1.0 | 186.6 | 193.5 | 1.04 | 198.9 | 198.7 |

  `regressions: []` (Exit 0 bei `--fail-on-regression`); 0 Fehler, 0 Abbrüche in allen 24 Kalt-/Warm-Läufen.
- **Befunde aus dem Vergleich:**
  - Time-to-first-evidence ist in allen vier Workflows gleich der Cold-Gesamtzeit — der Evidence-Call ist jeweils letzter Schritt der Kette; die Metrik ist damit honest (erste Evidenz kommt mit Abschluss des Evidence-Calls) und im Report als solcher dokumentiert.
  - Baseline-Verhalten im Hang-Workflow: Pause-Anfrage mit Fehlermeldung „Timed out waiting for DAP event 'stopped' after **NaN** ms" (NaN-Timeout in der Baseline); RC erkennt den bereits gestoppten Zustand und pausiert nicht (`requested:false`, `priorExecutionState:"stopped"`) — im Benchmark messbar gewordene Verhaltensverbesserung der Branch-Fixes (verankert in den Hang-Regressionstests).
  - compare (1.05) und dump (1.04) liegen innerhalb der 10-%-Schwelle — nicht als Regressione geflaggt; Crash/Hang-Gewinne (0.89/0.86) sind gemessene Mediane nahe der Prozess-Spawn-Rauschwelle und werden nur als „nicht schlechter, tendenziell schneller" behauptet, nicht als signifikant.
- **Messdaten (committet, maschinenlesbar):** `benchmark/results/workflow-e2e-baseline-c6e4cd5.json`, `benchmark/results/workflow-e2e-rc-0c57f01.json` (je 3 Repeats × 4 Workflows, Einzelwerte + Vergleichsabschnitt).
- **Betroffene Dateien:** neu `benchmark/workflow-e2e.mjs`, neu `benchmark/results/workflow-e2e-baseline-c6e4cd5.json`, neu `benchmark/results/workflow-e2e-rc-0c57f01.json`, `.gitignore` (`.qwen/tmp/`), `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`bench(workflow): add end-to-end workflow benchmark with baseline comparison`)
- **Testkommando/Ergebnis:** `node benchmark/workflow-e2e.mjs --repeats 3 --baseline … --fail-on-regression` → Exit 0, `regressions: []`, Erfolgsquote 1.0 in allen Workflows; `npm run check` → **397 Tests, 387 pass, 0 fail, 10 skip**, Exit 0 (Gate unter P3.11/P3.12 bestätigt; Benchmark ist kein Test-/Src-Pfad).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1 (beide Läufe identischer Host/Node); realer Adapter = LLVM lldb-dap (`C:\Program Files\LLVM\bin\lldb-dap.exe`)
- **Offene Risiken:** Nur 3 Repeats pro Workflow (Kalt-Läufe starten Adapter-Prozesse; Streuung <10 % beobachtet). `time_to_first_evidence` ist bei diesen Ketten strukturell gleich der Gesamtkzeit — bei längeren Workflows mit früher Evidenz (z. B. Snapshot vor Diagnosis) würde die Metrik differenzieren. CI-seitiger Wiederlauf (andere Hosts) steht aus; der Vergleich ist hostlokal gültig.

---

### P3.14 — Performance nur evidenzbasiert optimieren

- **Status:** abgeschlossen (2026-12-08) — Ergebnis: keine Code-Änderung nötig, die Evidenz spricht dagegen.
- **Auftrag (roadmap.md):** Hotspots aus Profiling (Parser, Buffering, Event-Ring, JSON, symbol probing, Snapshot-Aufbereitung) priorisieren. Begrenzte Caches mit Invalidierung bei Session-/Target-Wechsel; keine Optimierung auf Kosten der Policy oder Korrektheit. Jede Änderung separat benchmarken, nicht reproduzierbare Gewinne verwerfen.
- **Profiling (neuer Benchmark `benchmark/hotspots.mjs`, 200 Iterationen, deterministischer Fake-Adapter — bridge-seitige Kosten pro Aufruf, Adapter-Latenz separiert):**

  | Pfad | p50 (ms) | p95 (ms) | max (ms) |
  |---|---|---|---|
  | threads() | 0.049 | 0.131 | 5.664 (Einzel-Outlier, GC/Scheduling) |
  | stackTrace(levels=12) | 0.040 | 0.100 | 0.238 |
  | runtimeSnapshot(default) | 0.089 | 0.195 | 0.451 |
  | runtimeSnapshot(includeModules) | 0.085 | 0.132 | 0.187 |
  | assessSymbolHealth(pure, 12 Frames × 50 Module) | 0.003 | 0.008 | 0.171 |

  Ergänzend aus P3.12: Frame-Parser/JSON/Buffering p50 0.002 ms (340–430 k Frames/s); Event-Ring (200) und stderr-Slices sind bounded. Aus P3.13: Workflow-Cold-Starts 32–194 ms (dominiert von Adapter-Prozess-Start + echtem Adapter), Dump-Warm 199 ms (lldb-dap-Prozess).
- **Befund/Priorisierung:** Alle bridge-seitigen Hot-Pfade liegen bei p95 ≤ 0.2 ms — zwei bis drei Größenordnungen unter dem Adapter-Prozess-Start und den echten DAP-Antwortzeiten. Der Flaschenhals ist weder Parser noch Buffering noch Event-Ring noch JSON noch Symbol-Assessment noch Snapshot-Aufbereitung, sondern das Debugger-Prozess-Startup und die Adapter-Round-Trips.
- **Entscheidung:** Kein begrenzter Cache eingeführt — eine Cache-Schicht mit Invalidierung bei Session-/Target-Wechsel würde Komplexität und Invalidierungs-Risiko für <0.1 ms pro Aufruf erzeugen; die Policy- und Korrektheits-Anforderungen (keine Optimierung auf Kosten der Policy) würden ohne messbaren Nutzen verletzt. Keine Code-Änderung → nichts separat zu benchmarken; keine nicht-reproduzierbaren Gewinne behauptet.
- **Messdaten (committet, maschinenlesbar):** `benchmark/results/hotspots-rc-df007c4.json` (200 Iterationen, alle Einzel-Metriken).
- **Betroffene Dateien:** neu `benchmark/hotspots.mjs`, neu `benchmark/results/hotspots-rc-df007c4.json`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`bench(hotspots): profile bridge-side evidence paths (no cache needed)`)
- **Testkommando/Ergebnis:** `node benchmark/hotspots.mjs 200` → Tabelle wie oben (0 Fehler); `npm run check` → **397 Tests, 387 pass, 0 fail, 10 skip**, Exit 0 (unchanged; Hotspot-Benchmark ist kein Test-/Src-Pfad).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Der Einzel-Outlier (max 5.664 ms bei threads()) ist nicht reproduzierbar (GC/Scheduling) und wird nicht als Hotspot gewertet. Profiling misst den Fake-Adapter-Pfad; bei echten Adaptern dominieren die Round-Trip-Zeiten ohnehin (P3.13-Beleg). Falls später größere Snapshots/Module-Mengen üblich werden, Liniendiagnostik erneut erheben (Dokumentations-Meta-Regel: Messwerte nach jedem Lauf neu erheben).

---

### P3.15 — Coverage und Typqualität

- **Status:** abgeschlossen (2026-12-08) — Schwellen 68/74/79 → **70/76/80** angehoben; gemessen **86.26 % Zeilen / 83.47 % Branches / 87.95 % Funktionen** (Baseline zu Arbeitsbeginn: 84.97/82.63/86.78). Das 80 %+-Zeilen-Entwicklungsziel ist damit bereits überschritten.
- **Auftrag (roadmap.md):** Reale Runtime-Pfade statt trivialer Smoke-Tests; Ziel 70/76/80 nach stabilen Messungen. TypeScript strict ohne ts-nocheck/ungezielte any-Casts. DoD: Coverage-Delta pro Modul, begründete Restlücken, check:types und check:strict-budget grün.
- **Befund:** `src/dap/session.ts` war fast nur über Smoke-Pfade abgedeckt (Breakpoints/Evaluate/Start-Fehler); die eigentlichen Runtime-Zweige — Mutationen mit Stop-Wait, GDB-Launch-Ordnung (deferred/non-defer), GDB-VARIABLE-Paging-Retry, runtimeSnapshot-Sammlung mit Dedupe/Registers/Disassembly/Modulen/exceptionInfo/collectionErrors, Thread-Stop-Grenzfälle, Disconnect-Toleranz — waren ungetestet. Der `debug_adopt_child`-Handler-Body (Discovery → Child-Start → Launch/Attach → strukturiertes Ergebnis → Fehler-Cleanup) war komplett unbedeckt (30.41 % Modul-Coverage). zusätzlich: `.mjs`-Adapter waren auf Windows nicht direkt spawnbar (EFTYPE; `.cmd` ebenfalls EINVAL bei shell:false) — alle Tests umgingen das über `process.execPath`.
- **Änderungen:**
  - neu `fixtures/fake-dap-adapter-rich.mjs` — determinister DAP-Adapter mit 17 Verhaltens-Flags (Initialize-/Launch-Fehler, GDB-Defer/-Conf-Fail, Pause-Fehler/-Still, Fremd-Thread-Stop, GDB-Paging-Retry, Variables-/Modules-/Disassemble-Throw, Launch-Stop-Grund, zwei Threads, Continue-Ende, State-Fail, kein Entry-Stop, Disconnect-Exit).
  - neu `test/session-runtime-paths.test.mjs` — 28 Tests für die echten DapSession-Runtime-Pfade (inkl. Timeout-Pfad mit `requestTimeoutMs: 1000` und try/finally-Disconnect gegen Prozess-Hangs).
  - neu `test/child-debug-handler-regression.test.mjs` — 7 Tests für den kompletten Adopt-Handler (fail-closed ohne Flag, fehlender capture, Attach ohne pid, Launch-Adopt, Attach-Adopt, Initialize-Fehler mit Session-Cleanup, Discover-Fehler).
  - `test/adapter-spawn-error-regression.test.mjs` — +1 Test: `.mjs`-Adapter läuft über die aktuelle Node-Runtime.
  - `src/dap/connection.ts` (+ Spiegel) — `DapConnection.start` normalisiert bestehende `.mjs`/`.cjs`/`.js`-Dateien auf `process.execPath` + Skript-Argument; Windows EFTYPE und POSIX Execute-Bit-Fallen entfallen damit für JS-Adapter.
  - `package.json` — Coverage-Schwellen 68/74/79 → 70/76/80.
- **Coverage-Delta pro Modul (Zeilen/Branches/Funktionen, gemessen `npm run test:coverage`):** `session.js` 100.00/78.08/98.41 (Zeilen vollständig); `connection.js` 91.45/83.15/89.09; `child-debug.js` 80.93/66.22/83.33 (Restlücken: Schema-Describe-Lambdas und nicht-winjahe Discover-Zweige); `session-registry.js` 100.00/97.22/100.00.
- **Betroffene Dateien:** neu `fixtures/fake-dap-adapter-rich.mjs`, neu `test/session-runtime-paths.test.mjs`, neu `test/child-debug-handler-regression.test.mjs`, `src/dap/connection.ts`, `src/dap/connection.js`, `dist/dap/connection.js`, `test/adapter-spawn-error-regression.test.mjs`, `package.json`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`fix(dap): spawn JavaScript adapters through the Node runtime and cover real session paths`)
- **Testkommando/Ergebnis:** `node --test test/session-runtime-paths.test.mjs test/child-debug-handler-regression.test.mjs test/adapter-spawn-error-regression.test.mjs` → 39 Tests, 38 pass, 1 skip (POSIX-only), 0 fail; `npm run test:coverage` → Exit 0, all files 86.26/83.47/87.95; `npm run check` → **433 Tests, 423 pass, 0 fail, 10 skip**, Exit 0 (check:types 52/52 ohne @ts-nocheck, strict-budget 0 Diagnostics, check:docs 43 Links, check:package 0.19.4/52 Module).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** 10 Skip-Tests unverändert (Plattform-/CI-spezifisch, z. B. POSIX Execute-Bit, native Debugger-E2E). `session.js`-Branch-Coverage 78.08 % bleibt unter den Schwellen, weil defensive Fehlerzweige (z. B. Promise.race-Initialized-Pfad, interne Body-Validierungen) nur synthetisch erreichbar sind — Zeilen sind bei 100 %. `child-debug.js`-Branches 66.22 %: Restlücken sind beschreibende Schema-Lambdas ohne Laufzeit-Effekt; weitere Anhebung erst mit echten Adapter-Integrationstests (CI `native-debug.yml`) sinnvoll.

---

### P3.16 — Dokumentation / Agent-Kontext aktualisieren

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** README, QWEN.md, docs/README.md, Toolsets, Security/HOL Guard, Plattform-Guides, Remote, Postmortem, Client-Guides und Beispielkonfigurationen auf reale Features synchronisieren. Öffentliche Doku Englisch; keine falschen Versions-/Testclaims, keine lokalen Nutzerdaten. DoD: check:docs, installierte Paketdoku und Beispiele geprüft.
- **Befund:** README-Claims geprüft und korrekt (18-Core-Tools-Testpin in `skill-tool-consistency.test.mjs`; Client-Versionen seit `f6aa7bf` aktueller Stand; Toolsets-/Remote-/Postmortem-/Plattform-Guides synchron mit P0–P3-Verhalten). Veraltet waren: `docs/README.md` (CI-Minima 51/59/75 bzw. 68/74/79, „192 tests", Messwerte 70.01/77.40/81.71) und `QWEN.md` (Minima 68/74/79; Konvention 1 behauptete, die `src/**`-JS-Spiegel seien Teil des npm-Pakets — tatsächlich bündelt `files: dist` nur `dist/`, `src/*.js` ist Repo-Kompatibilitätsspiegel).
- **Änderungen:**
  - `docs/README.md` — aktuelle CI-Minima 70/76/80 mit gemessenen Werten 86.26/83.47/87.95; neuer Abschnitt „v0.20.0 coverage status (December 2026)" (433 Tests / 423 pass / 0 fail / 10 skip, Rich-Fixture-Suiten für echte Session-Runtime-Pfade und den `debug_adopt_child`-Handler, JS-Adapter-Spawn-Normalisierung); historischer November-Absatz explizit als historisch markiert.
  - `QWEN.md` — Coverage-Minima 70/76/80; Konvention 1 präzisiert (`dist/` im Paket, `src/*.js` Spiegel); Konvention 4 um `fake-dap-adapter-rich.mjs` und die JS-Adapter-Spawn-Normalisierung ergänzt.
- **Betroffene Dateien:** `docs/README.md`, `QWEN.md`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`docs: sync coverage status, adapter spawn behaviour and package facts`)
- **Testkommando/Ergebnis:** `npm run check:docs` → 43 GitHub-Links validiert, Exit 0; `npm run test:clients` → 6/6 pass (Claude/Codex/Gemini-Identity-Smokes + Beispielkonfigurationen), Exit 0; `npm pack --dry-run` → Paket enthält README/LICENSE/NOTICE/dist/qwen-extension.json/skills/scripts (docs/ und examples/ sind per `files`-Feld und check:docs-Regel bewusst GitHub-only), Exit 0; `npm run check` → siehe unten.
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Der Linux-Coverage-Claim bleibt bis zum ersten CI-Lauf mit den neuen Schwellen offen (docs/README verweist darauf). QWEN.md ist internes Arbeitsjournal (Deutsch zulässig); alle neuen öffentlichen Absätze sind Englisch.

---

### P4.01 — CI härten und vollständig prüfen

- **Status:** abgeschlossen (2026-12-08) — CI-Konfiguration vollständig geprüft, eine Lücke geschlossen.
- **Auftrag (roadmap.md):** ci.yml und alle vorhandenen Workflows lesen; Ubuntu/Windows × Node 20/22/24, Coverage, native, remote, postmortem, minidump, macOS, client-cli, CodeQL abdecken. Pinning, least privilege, timeouts, saubere Artefakte, keine PR-Secrets. Nur bestehende oder klar begründete neue Jobs. DoD: alle obligatorischen Jobs grün; externe/nicht verfügbare Jobs separat.
- **Befund (alle 10 Workflows gelesen):**
  - `ci.yml` — Matrix ubuntu/windows × Node 20/22/24 ✓, `npm run check` + `check:pack` + Build-Sync-Gate (`git diff --exit-code -- dist src`) ✓, Client-Compat-Job ✓, Coverage-Job (ubuntu/Node 22, `test:coverage` mit den neuen Schwellen 70/76/80 + transport/security-Tests) ✓. **Lücke:** keine `timeout-minutes` auf den drei Jobs.
  - `native-debug.yml` (Linux GDB/LLDB + rr + Windows CodeLLDB), `windows-minidump.yml`, `macos-native.yml`, `remote-debug.yml` (Loopback-GDB-Server), `postmortem.yml` (Ubuntu-GDB/LLDB-Core, Ubuntu-26.04-Current-GDB, Fedora-44-Docker-GDB18), `client-cli.yml` (gepinnte Claude Code 2.1.316 / Codex 0.166.0), `codeql.yml` (wöchentlich + PR), `release.yml` (OIDC, Vier-Datei-Versionsabgleich, Pflicht-Workflow-Gate, SHA256-Manifest, MCP-Registry-Publisher mit SHA256-Prüfung), `authenticated-client-e2e.yml` (manuell, `APPROVE_PAID_MCP_E2E`-Gate, Environment `paid-ai-e2e`) — alle mit Action-Pins (SHA + Versionskommentar), `permissions`-Blöcken, Timeouts und eigenem Artefakt-Handling.
  - Least Privilege: `contents: read` überall; Ausnahmen begründet — `security-events: write` (CodeQL), `contents/actions/id-token: write` (Release-Tag + OIDC). Secrets ausschließlich im manuellen Paid-Workflow (keine PR-Secrets). Alle Actions per Commit-SHA gepinnt; externe Tools (mcp-publisher v1.8.7) per URL + SHA256 verifiziert.
- **Änderungen:** `ci.yml` — `timeout-minutes: 20` (test-Job), `15` (client-compatibility), `15` (coverage) ergänzt; keine neuen Jobs.
- **Betroffene Dateien:** `.github/workflows/ci.yml`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`ci: bound the three CI jobs with explicit timeouts`)
- **Testkommando/Ergebnis:** `python -c yaml.safe_load` über alle 10 Workflows → „all workflows parse OK"; `npm run check` → 433 Tests / 423 pass / 0 fail / 10 skip, Exit 0 (vor der ci.yml-Änderung; ci.yml ist kein Test-/Src-Pfad). GitHub-Actions-Laufstatus: extern — erst nach Push auf `main`/PR verfügbar (siehe Offene Risiken).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Der tatsächliche CI-Grün-Run (alle obligatorischen Jobs) ist extern und steht bis zum Push aus; der Coverage-Job validiert den Linux-Claim mit den neuen Schwellen 70/76/80. `fedora-gdb18-core` zieht Fedora-44-Pakete zur Laufzeit (Netzabhängigkeit im CI).

---

### P4.02 — Abhängigkeiten und Dependabot

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** Historische PRs #77/#78/#79 zuerst als aktuellen Status ermitteln; Lockfile-Integrität, Node-Kompatibilität, SDK-Schema, TypeScript und Security-Advisories prüfen. Bumps einzeln, keine blinden Major-Updates; offline/fehlender Netzwerkzugriff dokumentieren. Keine Remote-Merges ohne Freigabe.
- **Befund (aktueller Stand, via `gh api` + `npm outdated`/`npm audit`):**
  - Die historischen PRs sind weiter **offen** (Dependabot, Upstream `spk-c/Qwen-dap-mcp`): #77 codeql-action/init 4.39.1→4.39.5, #78 codeql-action/analyze 4.39.1→4.39.5, #79 @types/node 26.6.6→26.6.11, plus #80 actions/setup-node 7.1.0→7.2.0. Keine davon gemergt (Remote-Merges ohne Freigabe).
  - Lokal innerhalb der Semver-Ranges: `@modelcontextprotocol/server` 2.4.0→**2.5.0** (core 2.5.0, zod 4.6.7 deduped — eine einzige zod-Instanz), `@types/node` 26.6.6→**26.6.11**, `zod` 4.5.x→**4.6.7** (`^4.5.4`-Range). `typescript` 7.0.2 und `@vscode/debugprotocol` 1.68.0 aktuell.
  - `npm audit`: **0 Advisories** (low→critical). Lockfile-Integrität: `npm ci` in allen Gates grün. Node-Kompatibilität: alle Runtime-Pakete `engines: node >=20` (typescript >=16.20) — konsistent mit `engines: >=20`. SDK-Schema: MCP-SDK 2.5.0 nutzt zod 4 (deduped), die zod-v4-Schemata der Tools unverändert.
  - Netzwerkzugriff verfügbar (`npm outdated`/`npm audit`/`gh api` alle erfolgreich) — kein Offline-Fall zu dokumentieren.
- **Änderungen:**
  - `.github/workflows/*.yml` (alle 10) — Action-Pins aktualisiert: `actions/setup-node` `949feb2…`→`8fccf15…` (v7.2.0), `github/codeql-action/init`+`analyze` `9b32540…`→`915412f…` (v4.39.5); `actions/checkout` v7-Pin unverändert (kein Dependabot-Vorschlag). YAML-Parser-Validierung: „workflows parse OK".
  - `package-lock.json` — Lockfile-Bumps (MCP-SDK 2.5.0, @types/node 26.6.11, zod 4.6.7); `package.json`-Ranges unverändert (Dependabot-Stil).
- **Betroffene Dateien:** `package-lock.json`, `.github/workflows/ci.yml`, `native-debug.yml`, `windows-minidump.yml`, `macos-native.yml`, `remote-debug.yml`, `postmortem.yml`, `client-cli.yml`, `codeql.yml`, `release.yml`, `authenticated-client-e2e.yml`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`chore(deps): bump MCP SDK, types and action pins within existing ranges`)
- **Testkommando/Ergebnis:** `npm audit` → 0 Vulnerabilities; `python yaml.safe_load` über alle 10 Workflows → OK; `npm run check` → **433 Tests, 423 pass, 0 fail, 10 skip**, Exit 0 (SDK-/Types-Bumps ohne Regression); `npm ls` → eine zod-Instanz 4.6.7, SDK 2.5.0.
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Die vier offenen Dependabot-PRs (#77–#80) bleiben im Upstream-Repo offen — ein Merge erfordert explizite Freigabe. Der CI-Coverage-Lauf mit den neuen Schwellen steht erst nach dem Push an.

---

### P4.03 — Reproduzierbares Build und Paket

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** `npm run build` zweimal, `git diff --exit-code -- dist src` auf Commit mit generierten Dateien, LF/CRLF prüfen. `npm run check:pack` und `npm pack` in temp; Tarball installieren und `node dist/index.js --help/--version` sowie MCP-Handshake aus installierter Kopie. Keine Dumps, Secrets oder lokalen `.qwen`-Konfigs im npm-Paket.
- **Befund:**
  - **Build-Impotenz:** zwei aufeinanderfolgende `npm run build`-Läufe (je „Built 52 TypeScript modules and generated JS mirrors"), danach `git diff --exit-code -- dist src` → **0** (Exit 0). Der committete Build bleibt synchron zum Source.
  - **LF/CRLF:** `.gitattributes` setzt `* text=auto eol=lf`; `git ls-files --eol` zeigt für `dist/index.js`, `src/index.ts` und `scripts/check-package-tarball.mjs` durchgängig `i/lf` (Index LF). Der diff-freie Zustand nach dem Doppelbuild schließt CRLF-Churn als Regression aus.
  - **Tarball-Gate (erster Lauf FEHLGESCHLAGEN):** `check:pack` meldete zwei Probleme durch den SDK-Bump auf 2.5.0: (1) neuer transitiver Baum `node_modules/@opentelemetry/api` (Abhängigkeit von `@modelcontextprotocol/server@2.5.0`, via `npm ls` bestätigt) nicht in der Bundled-Whitelist; (2) die `.js.map`-Verfallsregel griff auf die valide Upstream-Map `@opentelemetry/api/build/esm/api/context.js.map` (Begleit-`context.js` vorhanden, `sourcesContent` enthalten). Beides sind Gate-Prüfungen, keine Paketfehler.
  - **Paket-Inhalt:** Top-Level-Einträge im Tarball ausschließlich `LICENSE, NOTICE, README.md, dist, node_modules, package.json, qwen-extension.json, scripts, skills`; keine Treffer für `.qwen`, `.dmp/.mdmp/.etl`, `.env`, `secret`, `token`, `Health-Report`, `compile_commands`, `.lsp.json`, `.bak` (1699 Dateien; `files`-Allowlist plus Gate-Prüfungen).
  - **MCP-Protokoll-Beobachtung:** Der stdio-Server verpackt JSON **zeilenweise** (`JSON + '\n'`), nicht mit `Content-Length`-Framing — bestätigt durch `test/mcp-client-compat.test.mjs` und den erfolgreichen Handshake. Ein erster Handshake-Versuch mit Content-Length-Framing lieferte keine Antworten (Timeout).
- **Änderungen:**
  - `scripts/check-package-tarball.mjs` — (1) `node_modules/@opentelemetry/` in `bundledPrefixes` aufgenommen (legitime Laufzeitabhängigkeit des gebündelten SDK); (2) `.js.map`-Verfallsregel auf Nicht-Bundled-Pfade beschränkt (Upstream-Bundle darf valide Maps shippen, analog zur bestehenden `sourceMappingURL`-Ausnahme).
- **Betroffene Dateien:** `scripts/check-package-tarball.mjs`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Tests:**
  - `npm run check:pack` → **1699 Archive-Dateien verifiziert**, Extension-Manifest und Executable OK (nach den beiden Gate-Fixes).
  - `npm pack` → `slp-dev1-qwen-dap-mcp-0.19.4.tgz`; Installation in ein Temp-Verzeichnis (`npm install <tarball>` → „added 1 package"; die gebündelten `node_modules` reisen mit dem Tarball).
  - Aus installierter Kopie: `--version` → `0.19.4`; `--help` → vollständige Hilfe aus `dist/index.js`; **MCP-Handshake** (initialize + notifications/initialized + tools/list): `serverInfo {"name":"qwen-dap-mcp","version":"0.19.4"}`, `protocolVersion 2025-06-18`, **18 Tools** (agent tier).
  - `npm run check` (vollständiges Gate) → 52 Module ohne `@ts-nocheck`, strict-Budget 0, **433 Tests / 423 pass / 0 fail / 10 skip**, 43 Docs-Links OK, Paket 0.19.4 verifiziert. Exit 0.
- **Commit:** siehe Git-Log (`fix(pack): whitelist the opentelemetry bundle and scope the stale-map gate to dist`)
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Der Tarball enthält `@opentelemetry/api` als zusätzlichen Bundled-Zweig (+1 Paket im Closure) — beabsichtigt, da das SDK es zur Laufzeit braucht. Dieselben Workflows fahren das `check:pack`-Gate, der Fix greift dort automatisch.

---

### P4.04 — Versions- und Release-Metadaten (v0.20.0)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag (roadmap.md):** v0.20.0 lokal vorbereiten: package.json, package-lock.json, qwen-extension.json, server.json (alle Versionsfelder), `src/version.ts`-Verhalten, CHANGELOG.md, RELEASE-0.20.0.md. Version aus einer Quelle konsistent halten. Änderungen seit v0.19.4 sachlich beschreiben; Features, Fixes, Security und Breaking Changes explizit.
- **Befund:** Sechs Versionsfelder standen auf 0.19.4 (package.json, package-lock.json top-level + `packages[""]`, qwen-extension.json, server.json top-level + `packages[0]`). `src/version.ts` liest die Version zur Laufzeit per `createRequire` aus `package.json` — bereits Single Source of Truth, keine Änderung nötig. `git log v0.19.4..HEAD`: der gesamte P0–P4-Arbeitszug (~70 Commits) seit dem Tag. Breaking Changes: keine — nur additive Output-Felder (`instructionMatch`, neue Hypothesen-`kind`-Werte wie `non-crash-stop`, Befundtyp `instruction-pointer-unparsed`), im Journal jeweils explizit vermerkt.
- **Änderungen:**
  - Alle sechs Versionsfelder → **0.20.0** (package.json, package-lock.json ×2, qwen-extension.json, server.json ×2).
  - `CHANGELOG.md` — neuer Abschnitt `[0.20.0] - 2026-12-08 — Deep-audit hardening release` mit Features/Verhalten, Security, Testing/Coverage/Benchmarks, CI/Dependencies und explizitem „Breaking changes: None"-Abschnitt.
  - `RELEASE-0.20.0.md` (neu) — Release-Hinweise im Stil von RELEASE-0.19.1.md: Highlights, Breaking Changes, Install (`qwen extensions install` / `npx -y`), Links zu Doku/Changelog/Security-Policy.
- **Betroffene Dateien:** `package.json`, `package-lock.json`, `qwen-extension.json`, `server.json`, `CHANGELOG.md`, `RELEASE-0.20.0.md`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** siehe Git-Log (`chore(release): prepare v0.20.0 metadata and release notes`)
- **Testkommando/Ergebnis:** `node dist/index.js --version` → `0.20.0`; Sechs-Felder-Sync-Prüfung → `SYNC_OK`; `npm run check:package` → „Verified version 0.20.0 and generated JS/declarations for 52 modules"; `npm run check:pack` → `slp-dev1-qwen-dap-mcp-0.20.0.tgz`, 1699 Dateien verifiziert; `npm run check` (vollständig) → 433 Tests / 423 pass / 0 fail / 10 skip, 43 Docs-Links OK, Exit 0.
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Der Tag `v0.20.0` und die Veröffentlichung folgen erst in P4.07 (separates Freigabegate). `docs/README.md` und README verweisen weiterhin auf den npm-Publikationsstand — nach dem Publish zu prüfen (P4.07).

---

### Doku-Sync nach dem N-1…N-5-Fixbatch (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag:** Die Release-Dokumente an den Re-Audit-Fixbatch angleichen. `CHANGELOG.md`, `RELEASE-0.20.0.md` und `docs/README.md` nannten noch 433 Tests (423 pass, 10 skip) und die Coverage-Messung vom P3.15-Zeitpunkt (86.26/83.47/87.95); die fünf Re-Audit-Fixes selbst waren dort noch nicht beschrieben.
- **Befund:** `npm test` verifiziert **445 Tests, 434 pass, 0 fail, 11 skip** (12 Regressionstests seit der letzten Doku-Messung dazugekommen). `npm run test:coverage` → Exit 0, all files **86.61 % Zeilen / 83.58 % Branches / 88.14 % Funktionen** — leicht gestiegen, Schwellen 70/76/80 weiterhin eingehalten. Keine Content-Drift im Build (`git diff --ignore-cr-at-eol --stat` zeigt nur die drei Doku-Dateien).
- **Änderungen:**
  - `CHANGELOG.md` — Testzahl 433 → 445 (434 pass, 11 environment-gated skips); gemessene Coverage auf 86.61/88.14/83.58 aktualisiert; neuer Feature-Bullet „Re-audit hardening (N-1…N-5)" (Zombie-Cleanup + `readyConfirmed`-Flag, aggregierte Operation-Deadlines, Sticky-Terminal-Tracker über dem 200-Event-Cap, geteilter Strict-Base64-Decoder); neuer Security-Bullet für die `\$`-Escape-Unterstützung der Inspect-only-Policy.
  - `RELEASE-0.20.0.md` — Quality-Gates-Zeile auf 445/434/11 und 86.61/88.14/83.58 aktualisiert; neuer Highlight-Bullet „Re-audit hardening (N-1…N-5)".
  - `docs/README.md` — beobachtete Windows-Werte und der Abschnitt „v0.20.0 coverage status" auf 445 Tests bzw. 86.61/83.58/88.14 aktualisiert; Satz zu den Re-Audit-Regressionssuiten (Spawn-Error-Recovery, Strict-Base64, Sticky-Tracker, Deadline-Clamps) ergänzt.
- **Betroffene Dateien:** `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md`, `ROADMAP-PROGRESS.md`
- **Commit:** siehe Git-Log (`docs(release): record the N-1..N-5 batch and refreshed coverage metrics`)
- **Testkommando/Ergebnis:** `npm run check` → Exit 0: 52 Module ohne `@ts-nocheck`, strict-budget 0 Diagnosen, **445 Tests / 434 pass / 0 fail / 11 skip**, check:docs 43 Links, check:package 0.20.0/52 Module. `npm run test:coverage` → Exit 0 (86.61/83.58/88.14).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Keine neuen. Die Messwerte beschreiben den lokalen Windows-Lauf; der Linux-CI-Coverage-Claim bleibt dem ersten Push vorbehalten.

---

### Final-Review-Follow-up: n-4-Fix, m-2-Checkbox, n-3-Matrixpfad (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag:** Die Befunde des unabhängigen Final-Reviews (P4.05, Agent `code-reviewer-call_cdbbc12a0fb9ca28`, Snapshot bei HEAD `1303177`) abarbeiten: M-1 (Fix-Batch uncommitted), m-2 (P2.06-Checkbox), n-3 (F-24-Pfad in der Matrix), n-4 (`statSync`/`cwd`-Mismatch).
- **Befund:**
  - **M-1:** erledigt — der Agent reviewte gegen `1303177`; der N-1…N-5-Fix-Batch wurde danach als `e294ddd` (Code) + `548a87c` (Journal) + `cac0ce0` (Doku-Sync) committet. Der Review-Snapshot war älter als die aktuellen Commits.
  - **m-2:** bestätigt — `roadmap.md` P2.06 stand auf `[ ]`, obwohl der Journal-Eintrag „abgeschlossen" meldet (48/48 + Re-Audit).
  - **n-3:** bestätigt — beide F-24-Matrixzeilen nannten `src/toolset.ts` (Audit-Zeitpfad); der tatsächliche Fix-Anker ist `LOCAL_ARTIFACT_WRITE_ANNOTATIONS` file-lokal in `src/tools/runtime-v2.ts:35`, so korrekt im P2.03-Befund dokumentiert.
  - **n-4:** per rotem Test bestätigt — `isJavaScriptAdapterFile` prüfte `statSync(command)` gegen `process.cwd()`, während der Spawn `options.cwd` nutzte: Relativpfad-Adapter + abweichendes `cwd` → Normalisierung entfällt → Windows `EFTYPE` (POSIX: `EACCES` ohne Execute-Bit).
- **Änderungen:**
  - `src/dap/connection.ts` — `isJavaScriptAdapterFile(command, cwd?)` löst den Kommando-Pfad über `resolve(cwd, command)` vor `statSync` auf; `start()` reicht das bereits aufgelöste `cwd` weiter (`resolve` aus `node:path` importiert).
  - `test/adapter-spawn-error-regression.test.mjs` — neuer Test „a relative JavaScript adapter resolves against the spawn cwd" (Temp-Fixture + Custom-Cwd; rot vor dem Fix mit `EFTYPE`, grün danach).
  - `ROADMAP-PROGRESS.md` — F-24-Pfad in beiden Matrixzeilen korrigiert (n-3).
  - `roadmap.md` — P2.06-Checkbox gesetzt (m-2).
  - `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md` — Testzahl auf 446 (435 pass, 11 skip) und Coverage auf 86.76/88.36/83.59 aktualisiert;cwd-Follow-up erwähnt.
- **Betroffene Dateien:** `src/dap/connection.ts`, `src/dap/connection.js`, `dist/dap/connection.js`, `test/adapter-spawn-error-regression.test.mjs`, `ROADMAP-PROGRESS.md`, `roadmap.md`, `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md`
- **Commit:** `399e9a6` `fix(dap): resolve relative adapter paths against the spawn cwd`; Doku-Follow-up siehe Git-Log.
- **Testkommando/Ergebnis:** Rot: `node --test test/adapter-spawn-error-regression.test.mjs` → 1 fail (`EFTYPE`) vor dem Fix. Grün nach Fix + Build: 4 pass / 0 fail / 1 skip (POSIX-only). Finales Gate `npm run check` → **446 Tests, 435 pass, 0 fail, 11 skip**, Exit 0 (52 Module, 0 Strict-Diagnosen, 43 Docs-Links, Paket 0.20.0/52). `npm run test:coverage` → Exit 0, all files **86.76/83.59/88.36**.
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1
- **Offene Risiken:** Keine neuen. Der übrige Review-„Verdacht" (Ubuntu-CI für die Linux-only-Tests) klärt der erste CI-Grün-Lauf nach dem Push — in P4.01/P4.04 bereits vermerkt.

---

### CI-Fixbatch nach erstem Branch-Push: rr-Readiness, POSIX-Spawn-Hint, Runner-Perf (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag:** P4.07 — erster Branch-Push (`roadmap/v0.20.0`, PR [#81](https://github.com/spk-c/Qwen-dap-mcp/pull/81)) startet den ersten CI-Lauf der Linux-only-Tests. Erster Lauf: 4 fehlgeschlagene Jobs (`CI/coverage`, `CI/test` ubuntu 20/22/24, `native-linux-rr`).
- **Befund:**
  - **Test 32 (`adapter-spawn-error-regression`, „non-executable file … EFTYPE/ENOEXEC"):** Die Plain-Text-Datei ohne Execute-Bit scheitert unter POSIX beim Spawn mit `EACCES`, *bevor* die Executable-Form geprüft wird → Permission-Hint statt Format-Hint. Windows ist unberührt (`EFTYPE` unabhängig vom Bit) — der Test war deshalb nur lokal (Windows) grün gewesen.
  - **Test 231 (`rr-subprocess-regression`, N-2 `readyConfirmed`):** Die Fixture emittiert das Readiness-Muster nach `sleep 0.9`; bei `readyTimeoutMs=1000` prüft die Poll-Schleife bei ~900 ms (Race) und verlässt die Schleife bei 1000 ms ohne letzten Check → `readyConfirmed=false`, obwohl das Muster innerhalb des Timeouts eintrifft.
  - **`native-linux-rr` (neuer Job, erster Lauf):** `rr record` scheitert nach ~10 ms mit leerem Trace-Verzeichnis. Ubuntu 24.04 liefert `kernel.perf_event_paranoid=4`; rr braucht unprivilegiertes `perf_event_open` (Upstream-README: VM-Gäste werden unterstützt, „as long as the VM supports virtualization of hardware performance counters"). Die E2E-Assertion spiegelte rr' stderr/Exit-Status nicht breit.
- **Änderungen:**
  - `src/adapters/rr-replay.ts` — letzter Readiness-Check nach der Warteschleife: ein im letzten Poll-Intervall eingetroffenes Muster zählt als innerhalb des konfigurierten Timeouts beobachtet (N-2-Semantik präzisiert).
  - `test/adapter-spawn-error-regression.test.mjs` — `chmod 0o755` unter POSIX für den Non-Executable-Test → deterministisches `ENOEXEC` (Format) statt `EACCES` (Permission); Windows unverändert.
  - `test/rr-subprocess-regression.test.mjs` — `readyTimeoutMs` 1000 → 1500 (deterministische Margin zur 900-ms-Emission; die Test-Intention „über die alte 750-ms-Decke hinaus" bleibt erhalten).
  - `integration/rr-native.mjs` — die Record-Assertion spiegelt jetzt Exit-Status, Signal und stderr/stdout-Schwanz (Diagnosability künftiger rr-Fehlschläge).
  - `.github/workflows/native-debug.yml` — `sudo sysctl kernel.perf_event_paranoid=1` im `native-linux-rr`-Job.
- **Betroffene Dateien:** `src/adapters/rr-replay.ts`, `src/adapters/rr-replay.js`, `dist/adapters/rr-replay.js`, `test/adapter-spawn-error-regression.test.mjs`, `test/rr-subprocess-regression.test.mjs`, `integration/rr-native.mjs`, `.github/workflows/native-debug.yml`
- **Commit:** `f58a8e6` `fix(adapters): confirm a readiness pattern observed in the final poll of the rr replay timeout`; `eac3d0f` `test: align POSIX spawn-hint expectations, rr E2E diagnostics and runner perf defaults`
- **Testkommando/Ergebnis:** CI rot (ubuntu 20/22/24 + coverage + native-linux-rr, Logs via `gh api …/jobs/<id>/logs`) → Fixes → Build 52 Module → gezielte Tests `node --test test/adapter-spawn-error-regression.test.mjs test/rr-subprocess-regression.test.mjs` → 4 pass / 0 fail / 9 skip (win32, POSIX-/rr-Tests skippen wie dokumentiert). Volles Gate `npm run check` → **446 Tests, 435 pass, 0 fail, 11 skip**, Exit 0 (52 Module, 0 Strict-Diagnosen, 43 Docs-Links, Paket 0.20.0/52). Linux-Verifikation über den CI-Neulauf nach dem Push.
- **Exit-Code:** 0
- **Plattform:** win32 (lokal), ubuntu-24.04 (CI)
- **Offene Risiken:** rr auf GitHub-Runnern hängt weiterhin an der vPMU-Verfügbarkeit; falls `perf_event_paranoid=1` allein nicht genügt, zeigt die verbesserte E2E-Assertion rr' exaktes Fehlerbild im Log.

---

## RC-Abnahmebericht v0.20.0 (P4.06)

### Baseline-SHA / Arbeitsbranch / RC-SHA:

- **Baseline:** `c6e4cd528632062504d1b3c14c7ed742887bf262` (main, 14 Commits vor origin/main)
- **Arbeitsbranch:** `roadmap/v0.20.0` (von HEAD erzeugt; alle 14 bestehenden Commits erhalten, kein destruktiver Git-Befehl)
- **RC-SHA:** `eac3d0f` (RC-HEAD nach dem CI-Fixbatch; vorher `f3a2099` Abnahmebericht, `5d6e803` Final-Review-Follow-ups) — vollständige Liste via `git log --oneline c6e4cd5..HEAD`

### Aufgaben erledigt / offen / blockiert:

- **P0 (5/5 erledigt):** P0.01–P0.05 — Repository gesichert, Toolchain erfasst (Node v26.12.1, lldb-dap 22.1.8), Baseline gemessen (234 Tests, Coverage 75.00/80.54/80.09), 14 vorhandene Fix-Commits geprüft, Audit-Inventar synchronisiert.
- **P1 (12/12 erledigt):** P1.01–P1.12 — F-9/F-16/F-18/F-19/F-21/F-22/F-26/F-31/F-36/F-42/F-43/F-44/F-46/F-48 gefixt; Policy-Matrix vollständig (P1.09); DAP-Transport/Abbruch (P1.10); Ressourcen-/Timeout-Verträge (P1.11); Deep-Security-Review ohne offene kritische/hohen Befunde (P1.12).
- **P2 (10/10 + Re-Audit erledigt):** P2.01–P2.10 — Adapter-Erkennung, Evidence/Doku, Tool-Annotations, Diagnosequalität, Laufzeit-Workflows, Auditabschluss **48/48**, Session-Isolation, Capabilities/Fallbacks, Evidence-first, Seed-Stress (100+ Lebenszyklen). Re-Audit-Befunde **N-1–N-5 alle gefixt** (`e294ddd`).
- **P3 (16/16 erledigt):** P3.01–P3.16 — Extension-Bundle, Skill-Strukturierung, Toolset/MCP-Schema, Spawn-Diagnostik, lokales Modell-E2E mit strukturiertem Qwen-Tooltrace (Exit 0), Multi-Client (6/6 + echte Handshakes), authentifizierte Modell-E2E offline verifiziert (Paid-Lauf dokumentiert deferred), Windows-native E2E, Linux/macOS-E2E (CI), Remote/Postmortem, Ausgabe-Budget, Transport-/Workflow-Benchmarks ohne Regression, Hotspot-Profiling (keine Cache-Schicht nötig), Coverage-Schwellen 70/76/80, Doku-Sync.
- **P4 (6/7 erledigt, P4.07 läuft):** P4.01–P4.06 — CI-Timeouts, Dependencies + Action-Pins, reproduzierbares Build + Tarball-Gate, Release-Metadaten 0.20.0 (sechs Felder SYNC_OK), unabhängiger Final-Review (Verdict „RC ready nach M-1"; M-1/m-2/n-3/n-4 alle geschlossen: `e294ddd`, `399e9a6`, `5d6e803`), dieser Abnahmebericht. **P4.07 Veröffentlichung in Arbeit:** Branch gepusht, PR #81 erstellt; erster CI-Lauf brachte den CI-Fixbatch (`f58a8e6`, `eac3d0f` — rr-Readiness-Final-Check, POSIX-Spawn-Hint-Test, `perf_event_paranoid=1` im rr-Job); CI-Neulauf, dann Merge/Tag `v0.20.0` → Release-Workflow (OIDC) → npm + MCP-Registry.
- **Blockiert:** keine. **P5:** nicht Teil von v0.20.0 (nächste Version laut roadmap.md).

### Audit-Findings geschlossen / nicht zutreffend / offen (von 48):

- **Geschlossen: 48/48** — 47 IDs mit Commit + Regressionstest, F-29 bereinigt (P0.04 verifiziert: alle 5 Junk-Dateien weg, keine junk-getrackten Dateien). Schwerenzuordnung deckt sich mit `docs/bug-audit-2026-11-28.md`; die vier SUSPECTED-IDs (F-36/F-40/F-44/F-46) wurden vor dem Fix durch rote Tests reproduziert.
- **Re-Audit N-1–N-5:** alle gefixt (`e294ddd`; N-1 = F-49, mit Cross-Platform-Guard + Linux-E2E).
- **Final-Review M-1/m-2/n-3/n-4:** alle geschlossen (`e294ddd`/`548a87c`/`cac0ce0` für M-1, `399e9a6` für n-4, `5d6e803` für m-2/n-3).
- **Nicht zutreffend: 0. Offen: 0.**

### Testanzahl, Coverage, CI-Links, reale Adapter-/Client-Versionen:

- **Tests:** `npm run check` → **446 Tests, 435 pass, 0 fail, 11 skip** (Plattform-/CI-umgebungsabhängig), Exit 0; Baseline war 234/228/6 → **+212 Tests** netto. 52 Module ohne `@ts-nocheck`, 0 Strict-Diagnosen, 43 Docs-Links, Paket 0.20.0/52 Module.
- **Coverage:** `npm run test:coverage` → Exit 0, all files **86.76 % Zeilen / 88.36 % Funktionen / 83.59 % Branches** (Schwellen 70/76/80; Baseline 75.00/80.54/80.09). Windows-lokale Messung; der Linux-CI-Claim folgt mit dem ersten Push.
- **CI:** noch kein Lauf (Branch nicht gepusht) — obligatorisch: `ci.yml` (ubuntu/windows × Node 20/22/24, `npm run check` + `check:pack` + Build-Sync-Gate, Coverage-Job, Client-Compat-Job); ergänzend native-debug, windows-minidump, macos-native, remote-debug, postmortem, codeql, client-cli, release, authenticated-client-e2e (manuell). Alle 10 Workflows SHA-gepinnt mit expliziten Timeouts.
- **Adapter (real):** lldb-dap LLVM 22.1.8 (Windows-E2E, P3.08); GDB/LLDB-DAP/CodeLLDB/rr über die CI-Workflows (Linux); macOS über `macos-native.yml`; Remote-GDB-Server über `remote-debug.yml`; Windows-Minidump über `windows-minidump.yml`. GDB/rr lokal nicht verfügbar (dokumentiert, P0.02).
- **Clients (echte Handshakes):** Claude Code 2.1.247 (`claude mcp list` → `✔ Connected`), Codex CLI 0.174.0 (Status `enabled`), Qwen Code 0.29.6 (registriert + headless-Modell-E2E P3.01/P3.05); Gemini CLI/Cursor/VS Code: Beispielkonfigurationen via `test:clients` validiert (6/6), lokal nicht installiert.

### Benchmark Baseline → RC, Messbedingungen und Wiederholungen:

- **Transport:** `benchmark/dap-transport.mjs` — 1000 Frames × 5 Wiederholungen (Mediane), gleicher Host/Node, isolierte Worktrees: Baseline `c6e4cd5` vs RC `942e188`. Ratios p95: 0.87–0.96, p99: 0.73–0.90, Throughput: 1.06–1.09×; CPU/Frame identisch unter `process.cpuUsage`-Auflösung; RSS-Delta large ~16 MB (GC-Rauschen). `regressions: []`, Exit 0 bei `--fail-on-regression`. Messdaten: `benchmark/results/transport-baseline-c6e4cd5.json`, `transport-rc-942e188.json`.
- **Workflow-E2E:** `benchmark/workflow-e2e.mjs` — 3 Repeats × 4 Workflows, In-Process-Server (Toolset `full`, HOL Guard 0): Erfolgsquote 1.0 überall, `regressions: []`; messbare Verhaltensverbesserung (Baseline NaN-Timeout → RC strukturierter Stop-Zustand). Messdaten: `workflow-e2e-baseline-c6e4cd5.json`, `workflow-e2e-rc-0c57f01.json`.
- **Hotspots:** `benchmark/hotspots.mjs` — 200 Iterationen, deterministischer Fake-Adapter: bridge-seitige Kosten <0.1 ms/Aufruf → Entscheidung: keine Cache-Schicht (Invalidierungs-Risiko ohne messbaren Nutzen). Messdaten: `hotspots-rc-df007c4.json`.

### Security- und Kompatibilitätsrisiken:

- **Security:** `npm audit` 0 Advisories; Policy-Matrix (Profile × Toolsets × inspect-only × HOL Guard × Child-Opt-in × Remote-Allowlist) testverankert; Logger-Redaction (JWT/URL-Userinfo/Session-Keys); Evidence-Grenzen (Roots, Pfadidentität, JSON-Tiefe, Größen); keine offenen kritischen/hohen Befunde.
- **Kompatibilität:** Breaking Changes: keine — nur additive Output-Felder (`instructionMatch`, neue Hypothesen-`kind`-Werte wie `non-crash-stop`, Befundtyp `instruction-pointer-unparsed`); strikt parsende Clients sollten unbekannte Werte tolerieren.
- **Restrisiken:** Linux-CI-Claim (inkl. drei Linux-only-Tests) steht bis zum ersten Push aus; der Paid-Modell-E2E ist deferred (manueller Workflow, Struktur offline verifiziert); macOS/rr/Remote nur über die CI-Matrix belegt.

### Commit-Liste:

79 Commits `c6e4cd5..eac3d0f` auf `roadmap/v0.20.0` (vollständig: `git log --oneline c6e4cd5..HEAD`; pro-task-Referenzen in diesem Journal). Schlüssel-Commits:

- **P0/P1:** `078f745` (Audit-Report/Roadmap/Journal), `da92269` (LSP-Konfig), `37777f4` (F-9), `e86e17c` (F-16), `ef5d9c0` (F-18), `06844e0` (F-19), `854d19e` (F-21/22), `13b10ea` (F-26/48), `9b00985` (F-31), `34b55cd` (F-36/42/43/44/46), `0b65c46` (Policy-Matrix), `0ae5c7f` (Transport), `358f8e9` (F-23/32/34), `94cfc27` (Schema-Grenzen)
- **P2:** `9b80217` (F-17/33/35), `62780f5` (F-20/25/27/28), `30fc482` (F-24/41/45), `ff6ae55` (F-30/47), `54e7e32` + `b6cffdb` (F-37–F-40), `2444e34` (Lifecycle-Lock), `ced897b` (Capabilities), `f6bf6e6` (Klassifizierung), `87f26f4` (Stress), `e294ddd` (N-1…N-5)
- **P3:** `b7e4f11` (Extension-Bundle), `ba897bd` (Skill), `4f7a1e0` (Toolset/Cancel), `dd925c9` (Spawn-Diagnostik), `a7606e6` (Modell-E2E), `f6aa7bf` (Client-Doku), `66e0e96` (Shim-Fix), `c635dd7` (Minidump), `8ad8d2b` (rr-E2E), `942e188` (Output-Budget), `0c57f01`/`df007c4`/`58186c9` (Benchmarks), `4699f73` (Spawn-Normalisierung), `e1c9ee1` (Doku-Sync)
- **P4:** `88ba4e1` (CI-Timeouts), `7d5a15b` (Dependencies/Pins), `ab8f592` (Pack-Gate), `1303177` (Release-Metadaten), `399e9a6` (n-4-Fix), `5d6e803` (Doku-Follow-up)
- **P4.07/CI-Fixbatch:** `f3a2099` (RC-Abnahmebericht), `f58a8e6` (rr-Readiness-Final-Check), `eac3d0f` (POSIX-Spawn-Hint-Test, rr-E2E-Diagnose, `perf_event_paranoid=1`)

### Release-Status:

**Veröffentlichung läuft (P4.07)** — Version 0.20.0 in allen sechs Feldern konsistent, CHANGELOG + RELEASE-0.20.0.md aktuell, Tarball-Install + Handshake verifiziert, alle Gates grün (446/435/0/11, Exit 0). Branch gepusht, PR #81 offen; erster CI-Lauf ergab den CI-Fixbatch (`f58a8e6`, `eac3d0f`), CI-Neulauf steht aus. Tag `v0.20.0` + Publish nach CI-Grün am Merge-Commit.

### Nächste konkrete Aktion:

CI-Neulauf von PR #81 abwarten (inkl. Ubuntu-Coverage-Job, der drei Linux-only-Tests und `native-linux-rr` nach `perf_event_paranoid=1`) → Squash-Merge nach `main` (`(#81)`) → main-Workflow-Läufe abwarten → Tag `v0.20.0` → Release-Workflow (OIDC Trusted Publishing) → npm- und MCP-Registry-Version verifizieren → Smoke-Test des veröffentlichten Artefakts.

---

### CI-Fixbatch #2 nach zweitem CI-Lauf: Spawn-Confirm-Fenster, Startup-Event-Buffer, rr-PMU-Skip (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag:** P4.07 — zweiter CI-Lauf (HEAD `63b1af2`, PR [#81](https://github.com/spk-c/Qwen-dap-mcp/pull/81)): 7 rote Zellen — `test (ubuntu-latest, 20/22/24)`, `test (windows-latest, 20)`, `coverage`, `native-linux-rr`, `claude-codex`; grün: Windows 22/24, beide MCP-Client-Handshake-Jobs, `native-linux` (gdb/lldb-dap), `native-windows-codelldb`.
- **Befund:**
  - **Test 32 (`adapter-spawn-error-regression`, „a non-executable file fails with an executable-format hint (EFTYPE/ENOEXEC)"):** ubuntu 20/22/24 + claude-codex (Node 22): glibc ≥ 2.24 `posix_spawn` meldet Erfolg auch bei exec-Fehler; der Child exittet eine Tick nach dem `spawn`-Event mit 127. Der alte Code resolved `start()` sofort bei `spawn` → `assert.rejects` lief in „Missing expected rejection". Windows/Node 20: synchroner Spawn-Throw mit barem libuv-Code `UNKNOWN` (ERROR_BAD_EXE_FORMAT ohne Mapping) → kein Format-Hint → Test rot; Windows 22/24 (`EFTYPE`) grün.
  - **Coverage-Job:** `not ok 32` + `# fail 1` — derselbe Test; die Coverage-Werte selbst (CI: 88.95/84.12/89.54) lagen über den Schwellen 70/76/80.
  - **`native-linux-rr`:** `rr record` scheiterte mit `Unable to open performance counter with 'perf_event_open'; are hardware perf events available?` (ENOENT). `perf_event_paranoid=1` (Fixbatch #1) reichte nicht: Azure-Hosted-Runners exponieren je nach Konfiguration nur Software-/msr-/Tracepoint-Quellen ohne `cpu`-Hardware-PMU (runner-images #11789; rr' eigene CI nutzt self-hosted AWS mit paranoid=0).
  - **P1.10-Regression durch das Confirm-Fenster (lokal, erster Gate-Lauf):** Das 50-ms-Fenster verzögert das `resolve` von `start()`; die stdin-destroy-Fixture emittiert ihr `ready`-Event vor dem Resolve → `waitForEvent` (registriert danach) verlor es → Test lief in „DAP adapter exited while waiting for event 'ready'".
- **Änderungen:**
  - `src/dap/connection.ts` — Spawn-Confirm-Fenster (`SPAWN_CONFIRM_WINDOW_MS = 50`): nach dem `spawn`-Event wird bestätigt, dass der Child noch lebt, bevor `start()` resolved; Early-Exit → `failStart` mit Exit-Detail (127 → „not a valid executable for this platform", sonst „exited during startup (…)"); sync-Throw-Pfade (Windows) normalisieren den Hint. Startup-Window-Buffer (`startSettled`/`startupWindow`, Cap 200): Events im Fenster werden gesammelt; `waitForEvent` replayt sie direkt nach der Registrierung — behebt die P1.10-Regression.
  - `src/dap/errors.ts` — `spawnFailureHint`: `UNKNOWN` (Node-20-libuv auf Windows) fällt unter denselben Format-Hint wie `ENOEXEC`/`EFTYPE`.
  - `src/adapters/rr.ts` — neue Option `rrArgs?: string[]`, zwischen `record` und `-o traceDir` eingefügt.
  - `integration/rr-native.mjs` — `detectHardwarePmu()` prüft `/sys/bus/event_source/devices` auf `cpu`- oder `*pmu*`-Quellen; `rrTestSkip()` skippt die Record/Replay-Tests mit konkretem Host-Grund; `recordFixture` übergibt `rrArgs: ['-F']` (Xen-PMI-, freeze_on_smi- und Zen-SpecLockMap-Checkpoints).
  - `.github/workflows/native-debug.yml` — `native-linux-rr`: `kernel.perf_event_paranoid=0`, `kernel.yama.ptrace_scope=0`, `kernel.apparmor_restrict_unprivileged_userns=0` (spiegelt rr' github-actions-test.sh) mit Echo der Werte; neuer Schritt „Show perf PMU environment" (uname, event_source-Geräte, dmesg-Filter, lscpu).
  - `test/adapter-spawn-error-regression.test.mjs` — zwei neue Tests: Early-Exit-127-after-spawn-Rejection + gesunder Restart danach; Exit-3-Startup-Detail.
  - `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md` — Testzahl auf 448 (437 pass, 11 skip) und Coverage auf 86.71/88.43/83.37 aktualisiert; Spawn-Confirm-Fenster + Startup-Event-Buffer in der Doku erwähnt.
  - `roadmap.md` — P4.05 und P4.06 auf `[x]` gesetzt (Final-Review + RC-Abnahmebericht sind durch).
- **Betroffene Dateien:** `src/dap/connection.ts`, `src/dap/connection.js`, `dist/dap/connection.js`, `src/dap/errors.ts`, `src/dap/errors.js`, `dist/dap/errors.js`, `src/adapters/rr.ts`, `src/adapters/rr.js`, `dist/adapters/rr.js`, `integration/rr-native.mjs`, `.github/workflows/native-debug.yml`, `test/adapter-spawn-error-regression.test.mjs`, `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md`, `ROADMAP-PROGRESS.md`, `roadmap.md`
- **Commit:** `b660ee4` `fix(dap): confirm spawn health within a short window before start resolves`; `6f90f8b` `fix(adapters): pass rr record flags and skip replay without a hardware PMU`; Doku-Commit siehe Git-Log.
- **Testkommando/Ergebnis:**
  - `node --test test/adapter-spawn-error-regression.test.mjs test/rr-subprocess-regression.test.mjs` → 15 Tests, 6 pass, 0 fail, 9 skip (win32; POSIX-/rr-Tests skippen wie dokumentiert).
  - Erster Gate-Lauf nach dem Confirm-Fenster → 1 fail (P1.10 stdin-destroy, s. Befund) → Startup-Window-Buffer → `node --test test/transport-abort-regression.test.mjs test/adapter-spawn-error-regression.test.mjs test/transport-regression.test.mjs` → 31 Tests, 30 pass, 0 fail, 1 skip.
  - Volles Gate `npm run check` → Exit 0: 52 Module ohne `@ts-nocheck`, strict-budget 0 Diagnosen, **448 Tests / 437 pass / 0 fail / 11 skip**, check:docs 43 Links, check:package 0.20.0/52.
  - `npm run test:coverage` → Exit 0, all files **86.71 % Zeilen / 83.37 % Branches / 88.43 % Funktionen** (Schwellen 70/76/80).
- **Exit-Code:** 0
- **Plattform:** win32 (lokal), ubuntu-24.04 + windows-2022 (CI)
- **Offene Risiken:** rr auf GitHub-Runnern hängt weiterhin von der vPMU-Exposition ab; falls auch paranoid=0 nicht genügt, skippen die Record/Replay-Tests mit konkretem PMU-Grund statt undurchsichtig zu scheitern (Der „Show perf PMU environment"-Schritt zeigt den Runner-Zustand im Log). Windows-Node-20-Verhalten (`UNKNOWN`-Hint) ist erst über den CI-Neulauf belegbar.

---

### CI-Fixbatch #3: Release-Gate-Name und CodeQL-Sanitization-Fix (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag:** P4.07 — dritter CI-Lauf (HEAD `6c0513a`, PR [#81](https://github.com/spk-c/Qwen-dap-mcp/pull/81)): alle 8 Workflows `success`. Danach Release-Vorbereitung: `release.yml`-Gate gegen die actual Workflow-Namen prüfen, PR-Rollup-Vollständigkeit.
- **Befund:**
  - **`release.yml`-Gate veraltet:** Das Pflicht-Workflow-Gate matchte auf `"macOS native compatibility (experimental)"`; der Workflow heißt seit der Umbenennung nach v0.19.2 `macOS native compatibility` (`macos-native.yml:3`, im Run-Status bestätigt). Der nächste Release-Lauf wäre am Gate mit „Missing successful required workflow" gescheitert.
  - **CI-Lauf für `93b8ec0`:** alle 8 Workflow-Runs `success` (CI, Native debugger end-to-end, Native postmortem E2E, Loopback GDB remote E2E, Windows CodeLLDB minidump E2E, macOS native compatibility, Real CLI MCP registration, CodeQL). Der macOS-Job wartete ~10 Min in der Queue (Runner-Knappheit), lief dann aber durch.
  - **CodeQL-Status-Check `failure`:** 2 High-Severity-Alerts `js/incomplete-sanitization` — Alert #1 (state fixed) `src/adapters/codelldb-dump.js:15`, Alert #2 (state open) `src/adapters/codelldb-dump.ts:16`, beide seit 2026-11-01 auf main (`1f39c31`), Message: „This does not escape backslash characters in the input." Der PR hat die Dateien angefasst, daher zählten die Alerts als „new in this pull request".
  - **Ursache:** `quoteLldbPath` kettenete `.replace(/\\/g, '/')` (Backslash→Slash-Konvertierung) + `.replace(/"/g, '\\"')` + `.replace(/\$/g, '\\$')`. CodeQL modelliert das Quote-Escaping als Sanitizer und bemängelt, dass Backslashes im Input nicht escapet, sondern konvertiert werden. Der Kommentar in `request-policy.ts` beschrieb bereits die beabsichtigte `\\`-Ausgabe — der Code lieferte `/`.
- **Änderungen:**
  - `.github/workflows/release.yml` — Pflicht-Gate matchet jetzt `"macOS native compatibility"`.
  - `src/adapters/codelldb-dump.ts` (+ Spiegel) — `quoteLldbPath` escaped in einem Pass: `/[\\"]|\$/g` → vor jedes Treffer-Zeichen (`\`, `"`, `$`) ein Backslash. Windows-Pfade werden als `C:\\foo`-Paare in den LLDB-Command injiziert; `CODELLDB_DUMP_COMMAND` in `request-policy.ts` akzeptiert `\\`-Paare bereits (`\\["\\$]`).
  - `test/adapter-config-regression.test.mjs` — +1 Test „escapes backslashes so Windows-style paths stay literal" (Temp-Fixture mit Backslash-Verzeichnis; rot vor dem Fix: alter Code lieferte 0 `\\`-Paare, weil alle Backslashes zu `/` wurden).
  - `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md` — Testzahl 449 (438 pass, 11 skip), Coverage 86.80/83.43/88.36; Fixbatch-#2- und CodeQL-Erwähnungen ergänzt.
- **Betroffene Dateien:** `.github/workflows/release.yml`, `src/adapters/codelldb-dump.ts`, `src/adapters/codelldb-dump.js`, `dist/adapters/codelldb-dump.js`, `test/adapter-config-regression.test.mjs`, `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md`, `ROADMAP-PROGRESS.md`
- **Commit:** `93b8ec0` `ci(release): match the renamed macOS workflow in the release gate`; `ef740bd` `fix(adapters): escape backslashes, quotes and dollars in one pass for LLDB dump paths`; Doku-Commit siehe Git-Log.
- **Testkommando/Ergebnis:**
  - Gezielt: `node --test test/adapter-config-regression.test.mjs test/security.test.mjs` → 27 Tests, 27 pass, 0 fail, 0 skip (inkl. neuem Backslash-Test).
  - Volles Gate `npm run check` → Exit 0: 52 Module ohne `@ts-nocheck`, strict-budget 0 Diagnosen, **449 Tests / 438 pass / 0 fail / 11 skip**, check:docs 43 Links, check:package 0.20.0/52.
  - `npm run test:coverage` → Exit 0, all files **86.80 % Zeilen / 83.43 % Branches / 88.36 % Funktionen**; `codelldb-dump.js` 100.00/100.00/100.00.
  - CI-Lauf für `93b8ec0`: 8/8 Workflow-Runs success. CodeQL-Alert-Clearance folgt mit dem Run für `ef740bd` (extern).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1 (lokal); ubuntu-24.04 + windows-2022 + macos-15 (CI)
- **Offene Risiken:** Ob der CodeQL-Check für `ef740bd` grün wird (0 neue Alerts), erst nach dem Push belegbar — die 2 alten Alerts (#1 fixed, #2 open) sind main-seitig und schwinden, sobald die Analyse die Datei nicht mehr flaggt.

---

### Nächste konkrete Aktion (Stand CI-Fixbatch #3):

CI-Run für `ef740bd` abwarten (inkl. CodeQL-Check → 0 neue Alerts erwartet) → bei Grün: Squash-Merge PR #81 nach `main` (`(#81)`) → main-Workflow-Läufe abwarten → Tag `v0.20.0` → Release-Workflow (OIDC Trusted Publishing) → npm- und MCP-Registry-Version verifizieren → Smoke-Test des veröffentlichten Artefakts.

---

### CI-Fixbatch #4: rr-5.10.0-Quellbuild und CPU-Probe-Skip (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Auftrag:** P4.07 — PR #81 squash-merged als `def4570` auf `main`. Die main-Workflow-Läufe ergaben 11/12 successes; die einzige rote Zelle war `native-linux-rr` mit `[FATAL ./src/PerfCounters_x86.h:125:compute_cpu_microarch()] Intel CPU type 0xa06d0 unknown`. Das Release-Gate prüft alle 8 Pflicht-Workflows gegen den getaggten Commit — ein Tag auf `def4570` würde am Gate mit „Missing successful required workflow: Native debugger end-to-end" scheitern.
- **Befund:**
  - **Runner-CPU:** Der Azure-Runner exponierte `Intel(R) Xeon(R) 6975P-C` (Granite Rapids; 4 CPUs), rr aus Ubuntu noble als Package `5.7.0-2ubuntu0.24.04.1` (`rr version 5.7.0` im Job-Log). `git diff` zwischen `364badd` (Branch-HEAD) und `def4570` (Merge) ist leer — der Ausfall ist rein environmentspezifisch (Runner-CPU-Modell), keine Inhaltsregression.
  - **rr-5.7.0-CPU-Tabelle:** `compute_x86_microarch_from_cpuid` switcht auf `cpu_type = eax & 0xF0FF0`; die Tabelle endet bei `0xb0670` (Raptor Lake) bzw. `0x806f0` (Sapphire Rapids). Granite Rapids (`0xa06d0` = family 6, model 0xad nach CPUID-Decode) fehlt → `CLEAN_FATAL() << "Intel CPU type ... unknown"` bereits während der Record-Initialisierung, vor jedem `-F`-Checkpoint.
  - **Upstream-Fix:** Commit `0b91a148a` (2025-07-29, „add Granite Rapids support") ist Vorfahre von Tag `5.10.0` (erschienen 2026-10-15), aber nicht von 5.7.0/5.8.0/5.9.0 (verifiziert per `compare/0b91a148a...<tag>`: 5.10.0 `ahead_by=159`, die älteren `behind`). Ubuntu noble shippt nur 5.7.0.
  - **Build-Rezept:** rr' eigene `github-actions-build.sh` nutzt `g++-multilib cmake g++ pkg-config zlib1g-dev python libacl1-dev ninja-build capnproto libcapnp-dev gdb lldb python3-pexpect libzstd1 libzstd-dev jq libc6-dbg` mit `cmake -G Ninja -DCMAKE_BUILD_TYPE=DEBUG -Dstaticlibs=FALSE`.
- **Änderungen:**
  - `.github/workflows/native-debug.yml` — `native-linux-rr`: Timeout 15→20 min. apt installiert `g++-multilib cmake ninja-build pkg-config libacl1-dev zlib1g-dev libzstd1 libzstd-dev capnproto libcapnp-dev python3` (nach rr' CI-Rezept); das apt-`rr`-Package entfällt. Neuer Schritt „Build rr 5.10.0 from source": Shallow-Clone von Tag `5.10.0`, `cmake -G Ninja -DCMAKE_BUILD_TYPE=DEBUG -Dstaticlibs=FALSE`, `cmake --build`, `sudo cmake --install` (`rr` landet in `/usr/local/bin/rr`, `librrpreload` via `$ORIGIN`-RPATH).
  - `integration/rr-native.mjs` — CPU-Probe: bei `RUN_RR_TESTS=1` läuft beim Modul-Load ein einziger echter `rr record` (Fixture, `-F`, 60-s-Timeout). Scheitert er mit `CPU (type|family) ... unknown`, skippt `rrTestSkip()` die Record/Replay-Tests mit dem konkreten rr-Output (`rr <version> does not recognize this host CPU microarchitecture: ...`). Probe-Trace-Dir wird per `rmSync` aufgeräumt; andere Probe-Fehler werden von den Tests selbst gemeldet.
  - `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md` — dritter CI-Follow-up erwähnt; Coverage-Werte auf den aktuellen Lauf aktualisiert.
- **Betroffene Dateien:** `.github/workflows/native-debug.yml`, `integration/rr-native.mjs`, `CHANGELOG.md`, `RELEASE-0.20.0.md`, `docs/README.md`, `ROADMAP-PROGRESS.md`
- **Commit:** `ci(native): build rr 5.10.0 from source and skip on unrecognized host CPUs`; Doku-Commit siehe Git-Log.
- **Testkommando/Ergebnis:**
  - `node --check integration/rr-native.mjs` → SYNTAX_OK.
  - Volles Gate `npm run check` → Exit 0: 52 Module ohne `@ts-nocheck`, strict-budget 0 Diagnosen, **449 Tests / 438 pass / 0 fail / 11 skip**, check:docs 43 Links, check:package 0.20.0/52.
  - `npm run test:coverage` → Exit 0, all files **86.79 % Zeilen / 83.38 % Branches / 88.36 % Funktionen** (Schwellen 70/76/80).
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1 (lokal); ubuntu-24.04 (CI)
- **Offene Risiken:** Der Quellbuild von rr 5.10.0 ist erst über den CI-Lauf des neuen PR belegbar (Build-Zeit auf 4-Core-Runnern < 5 min erwartet; Job-Timeout 20 min). Falls ein Runner-CPU-Modell auch 5.10.0 unbekannt ist, skippen die Record/Replay-Tests mit dem konkreten rr-Output statt undurchsichtig zu scheitern.

---

### Nächste konkrete Aktion (Stand CI-Fixbatch #4):

PR für den rr-Quellbuild-Fix opened → CI-Lauf abwarten (inkl. `native-linux-rr` mit rr-5.10.0-Quellbuild) → bei Grün: Squash-Merge nach `main` → main-Workflow-Läufe abwarten → Tag `v0.20.0` → Release-Workflow (OIDC Trusted Publishing) → npm- und MCP-Registry-Version verifizieren → Smoke-Test des veröffentlichten Artefakts.

---

### CI-Fixbatch #4 Follow-up: lldb-Probe im rr-Quellbuild (2026-12-08)

- **Status:** abgeschlossen (2026-12-08)
- **Merge-Resolution vor PR #82:** PR #81 war als `def4570` squash-merged, dadurch lag der Merge-Base nur bei `1f39c31` — alle 6 geänderten Dateien conflicted (add/add bzw. Content). `git merge origin/main -X ours` auf `roadmap/v0.20.0` → Merge-Commit `1856588`, Baum identisch zu `cff287d` (Diff leer), PR #82 `MERGEABLE`.
- **Befund CI-Lauf `1856588`:** 7/8 Workflows success; `Native debugger end-to-end` (Run 48173612583) fiel in `native-linux-rr` beim cmake-Configure von rr 5.10.0 mit `CMake Error at CMakeLists.txt:472 (message): Couldn't find lldb.` zurück. rr prüft bei `WILL_RUN_TESTS` (Default via `BUILD_TESTS`, `CMakeLists.txt:62`) die Binaries `gdb` und `lldb` per `--version`-Aufruf (`CMakeLists.txt:464-474`) plus den Python-Import `pexpect` (`CMakeLists.txt:443-457`) und warnt ohne `jq` (`CMakeLists.txt:459-462`). Die apt-Zeile des Jobs hatte nur `gdb`, aber kein `lldb`.
- **Änderung:** `.github/workflows/native-debug.yml` — apt-Zeile um `lldb python3-pexpect jq` ergänzt (rr' eigenes CI-Rezept nutzt `gdb lldb python3-pexpect jq`; alle drei Pakete in Ubuntu noble verfügbar, `lldb` → 18).
- **Betroffene Dateien:** `.github/workflows/native-debug.yml`, `ROADMAP-PROGRESS.md`
- **Testkommando/Ergebnis:** Kein Code-Change (nur Workflow-YAML + Journal) — volles Gate läuft im CI; CI-Lauf des neuen Branch-HEADs folgt.
- **Exit-Code:** 0
- **Plattform:** win32, Node v26.12.1 (lokal); ubuntu-24.04 (CI)

---

### Nächste konkrete Aktion (Stand CI-Fixbatch #4 Follow-up):

CI-Lauf des neuen Branch-HEADs abwarten (8/8 successes erwartet, insbesondere `native-linux-rr` mit rr-5.10.0-Quellbuild) → bei Grün: Squash-Merge PR #82 nach `main` → main-Workflow-Läufe abwarten → Tag `v0.20.0` → Release-Workflow (OIDC Trusted Publishing) → npm- und MCP-Registry-Version verifizieren → Smoke-Test des veröffentlichten Artefakts.

---
