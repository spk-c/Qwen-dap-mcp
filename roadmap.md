# ROADMAP — Qwen DAP MCP

**Stand:** 2026-12-08 | **Ziel:** v0.20.0 Release Candidate, danach v0.21.x
**Arbeitsbasis:** `main` @ `c6e4cd528632`, Paket v0.19.4, 14 lokale Commits vor origin/main.
**Ausführung:** Qwen Code, autonom in nachvollziehbaren kleinen Arbeitspaketen.
**Projekt:** lokaler DAP→MCP-Bridge für native C/C++-Debugging-Workflows mit Qwen Code, Claude Code, Codex und weiteren MCP-Clients. Node >=20, ESM, TypeScript strict, GDB DAP, LLDB DAP, CodeLLDB, rr.
**Quellen:** QWEN.md, bisherige roadmap.md (05.12.), docs/bug-audit-2026-11-28.md (F-1–F-48), lokale Git-Historie, package.json, src/toolset.ts, qwen-extension.json und CI-Konfiguration. Der neue Plan ersetzt die alte Roadmap, nicht den Audit.

## 0. Arbeitsauftrag für Qwen

Lies diese Datei vollständig, dann QWEN.md, CONTRIBUTING.md und SECURITY.md. Verwende den projektspezifischen Deep-Audit-Skill, soweit vorhanden. Beginne bei P0 und arbeite die Aufgaben in Abhängigkeitsreihenfolge ab. Nicht bei einem ersten Fehler aufhören: Ursache diagnostizieren, korrigieren, reproduzierbar testen und fortfahren. Bei echten externen Blockern den Status dokumentieren und unabhängige Aufgaben weiterbearbeiten.

- Status jeder Aufgabe direkt hier pflegen: [ ] offen, [x] abgeschlossen. Bei blockierten Aufgaben [ ] stehen lassen und BLOCKED mit Ursache, Nachweis und nächstem Schritt ergänzen. Bereits vorhandene Commits nicht erneut implementieren; erst verifizieren.
- Lege bei Arbeitsbeginn ROADMAP-PROGRESS.md als laufendes Journal an: ID, Status, betroffene Dateien, Commit-SHA, Testkommando, Exit-Code, Testergebnis, Plattform, offene Risiken. Keine Secrets oder Dumps ins Journal.
- Keine destruktiven Git-Befehle, kein Reset/Rebase fremder Änderungen, kein force push, kein blindes git add -A. Lokale untracked Dateien nicht überschreiben oder löschen. Entwicklungsbranch aus aktuellem HEAD, bestehende 14 Commits erhalten. Nur beabsichtigte Dateien stagen.
- Quellcode ausschließlich in src/**/*.ts bearbeiten; src/**/*.js und dist/** über npm run build generieren. Neue Module erfordern bewusstes Update der 52-Modul-Gates. Keine Abschwächung von strict, Coverage, Security, Assertions oder CI zur Erlangung grüner Tests.
- Jeder Fix: erst Befund am aktuellen Code nachvollziehen, möglichst roter Regressionstest, minimaler Fix, gezielter Test, danach vollständige Gates. SUSPECTED-Befunde nicht blind patchen: reproduzieren oder mit belastbarem Gegenbeleg als nicht zutreffend schließen.
- Bestehende Toolnamen, Parameter und Ergebnisse kompatibel halten. Neue optionale Felder, sinnvolle Defaults und explizite Versions-/Migrationshinweise statt stiller Vertragsbrüche.
- Nur eigene/autorisierte Fixture-Prozesse, Dumps und Remote-Ziele verwenden. Keine Debugger-Attaches an beliebige Systemprozesse, keine dauerhaften Änderungen am System. Keine Lockerung von HOL Guard oder Security-Profilen.
- Standard-CI offline/credential-free halten. Keine kostenpflichtigen Modellaufrufe, externen Publishes, Tags oder Remote-Änderungen ohne separate Freigabe. Lokal bis zum Release Candidate vorbereiten.
- Abschlussbericht: alle Aufgaben-IDs mit Status, gemessene Vorher/Nachher-Werte, Commit-Liste, Test-/CI-Nachweise, verbleibende Blocker. Nicht ausgeführte Tests niemals als bestanden ausgeben.

### Prioritäten und Gates

P0 = Baseline/Arbeitsintegrität; P1 = Korrektheit/Sicherheit/Release-Blocker; P2 = Robustheit und vollständiger Audit-Abschluss; P3 = Qwen-DX, Plattformen und Leistungsoptimierung; P4 = Release Candidate; P5 = nächste Version (nicht Teil von v0.20.0, außer ausdrücklich vereinbart).

Für v0.20.0 müssen P0–P4 abgeschlossen oder nicht-kritische Restpunkte ausdrücklich begründet und separat freigegeben sein. P0/P1-Fehler, Datenverlust, Ressourcenlecks, fehlgeschlagene obligatorische Gates oder nicht verifizierte Sicherheitspfade blockieren den Release. P5 erst nach RC-Abnahme beginnen.

## 1. Bestandsaufnahme (keine neuen Tests durch Erstellung dieser Roadmap)

- 270 getrackte Dateien; 52 TypeScript-Runtime-Module laut QWEN.md und Build-Gate.
- Git meldete vor der Roadmap-Änderung keine staged/unstaged Änderungen an getrackten Dateien, aber fünf untracked Einträge: .lsp.json, .qwen/, QWEN.md, docs/bug-audit-2026-11-28.md, roadmap.md. Diese einzeln klassifizieren und erhalten.
- Bisherige Qualitätsbaseline vom 05.12.: 205/205 Tests; Linux-Coverage 72,35 % Zeilen / 79,03 % Funktionen / 81,11 % Branches. Historische Werte, **nicht aktuell nachgemessen**.
- Aktuelle Coverage-Gates: 68/74/79. CI Ubuntu/Windows × Node 20/22/24; zusätzlich native, macOS, Remote, Postmortem, Minidump, CodeQL und Client-Workflows.
- Tool-Tiers: agent (18), forensics (31 laut aktueller Set-Definition), full (Inventar ermitteln). inspect / local-debug / advanced sind getrennte Sicherheitsprofile.
- Audit F-1–F-48: 14 Findings haben zuordenbare lokale Fix-Commits, F-29 ist laut alter Roadmap bereinigt und in der aktuellen Statusliste nicht mehr sichtbar; 33 Findings ohne eindeutigen Abschlussnachweis. Das ist ein Arbeitsinventar, keine Bestätigung von Fehlern im heutigen Code.

### Bereits lokal implementiert, aber frisch zu validieren

| Befund | Commit | Inhalt |
|---|---|---|
| DX EOL | 24cbb3e | LF für Build-Spiegel |
| F-1 | 48bd154 | Dot-Segment-Normalisierung |
| F-2 | 9db17f5 | Writer-Waiter Rejection |
| F-3 | 7b10396 | Watch-Cleanup |
| F-4 | c269a6b | Postmortem-Guards |
| F-6 | a53c255 | Reverse-Request-Isolation |
| F-8 | ca548bd | Signed-Hex-Parser |
| F-12 | a5becf0 | rr Readiness-Timeout |
| F-10, F-11 | bc7d1e1 | Runtime-v2 Session-/Toolverträge |
| F-13 | 8641ab8 | Run-to-stop Timing |
| F-14 | aaeb22f | Fatal stdio exit |
| F-15 | 9a5f726 | Gemeinsame Pfadnormalisierung |
| F-5 | fd3a2db | Thread-Stop OperationContext |
| F-7 | c6e4cd5 | Timeline absolute Sequenz |

## P0 — Arbeitsbasis, Baseline, bestehende Fixes

- [x] **P0.01 — Repository sichern und orientieren.** git status --short --branch, git log, git diff, git remote -v (Zugangsdaten nicht protokollieren), vorhandene Branches und lokale Dateien prüfen. Aus HEAD einen neuen Branch z. B. roadmap/v0.20.0 erzeugen, falls noch kein passender Branch existiert. DoD: Baseline-SHA, Branch und untracked Inventar im Journal, keine fremden Änderungen verloren.
- [x] **P0.02 — Toolchain und Umgebung erfassen.** Node/npm, TypeScript, Qwen Code, verfügbare native Adapter, Compiler, Python/HOL Guard, OS, Architektur, installierte Abhängigkeiten und lokale LSP-Konfiguration prüfen. Keine globalen Installationen erzwingen. npm ci nur im Projekt bzw. isolierten Testverzeichnis. DoD: reproduzierbare Versionsliste, fehlende optionale Tools separat.
- [x] **P0.03 — Aktuelle vollständige Baseline.** npm run check, npm run check:pack, npm run test:coverage, npm run test:clients, npm run bench:transport. Testanzahl, Fehler, Coverage, Zeit, RSS soweit messbar dokumentieren. Vorhandene Scripts und Workflows lesen. DoD: echte Exit-Codes, keine historischen Werte als aktuelle Messung.
- [x] **P0.04 — 14 vorhandene Fix-Commits prüfen.** Diff und Regressionstests der Tabelle einzeln prüfen; F-1/F-2 zuerst. Testgruppen address-parser, find-writer, safety, transport, rr-subprocess, runtime-v2, tool-lifecycle, run-to-stop, stdio-fatal-exit, thread-stop-wait, thread-timeline und runtime-diagnostics ausführen. EOL-Gate im sauberen Commit prüfen. DoD: je F-ID Testnachweis, fehlende Fälle ergänzen, F-29 Status bestätigen.
- [x] **P0.05 — Audit-Inventar synchronisieren.** Alle 48 F-IDs in einer Statusmatrix abbilden; aktuelle Dateipfade statt historischer Zeilennummern verwenden. Auditbericht als historisches Dokument erhalten, aktuelle Befunde separat ergänzen. Prüfe QWEN.md, .lsp.json, .qwen/ auf portable Inhalte und Secrets vor einer expliziten Commit-Entscheidung. DoD: kein Finding verloren, alle 48 eindeutig verfolgbar.

## P1 — Korrektheit, Sicherheit und Lebenszyklus

- [x] **P1.01 — F-9 Dump-Modus korrekt aufräumen.** src/tools/agent-diagnostics.ts: Adapter-Ownership, Registrierung, Reset und Cleanup bei Fehlern vor/nach Handshake, Dump-Open und Snapshot prüfen. Tests mit Fault-Injection, Timeout, Abbruch, Doppeldisconnect. DoD: kein verwaister Adapter, keine fremde Session beendet.
- [x] **P1.02 — F-16 Instruktionszuordnung und UNC.** src/diagnostics/intelligent-diagnosis.ts: exakte IP bevorzugen; nur nach belegter Instruktionsspanne zuordnen, unklare Zuordnung markieren. UNC-Root und Source-Mapping gemeinsam normalisieren. Tests für Adressen vor/nach IP, Lücken, ASLR, UNC. DoD: keine erfundene Crash-Instruktion.
- [x] **P1.03 — F-18 Autonomous-Agent-State.** src/diagnostics/autonomous-cycle.ts: Schema für Status, History, monotone Iterationen, Grenzen, Version, terminale Zustände und ungültige Importdaten. Keine unbounded Wiederholungen; ursprünglichen Repro und Verifikation erhalten. DoD: invalid state rejected, valider alter State weiterhin nutzbar oder explizit migriert.
- [x] **P1.04 — F-19 Modul-/Adresszuordnung.** src/diagnostics/runtime-v2.ts und address-parser: Adapter-Formate aus Fixtures prüfen, mehrteilige Hex-Darstellungen korrekt/ausdrücklich unsupported, BigInt statt unsicherer Number-Konvertierung, Range-Grenzen, fehlende IP separat. DoD: unknown nicht als outside-module ausgeben; Windows-/Linux-Formate abgedeckt.
- [x] **P1.05 — F-21/F-22 Logging.** src/logger.ts: rekursive Redaction von JWT, Session-Token, Authorization, URL-Userinfo, bekannten Secret-Keys; strukturierte Fehler ohne Secret-Leak, ungültige Log-Level erkennbar und sicher behandeln. Stdout bleibt MCP-only. DoD: logger-security mit synthetischen Test-Secrets und verschachtelten Payloads grün.
- [x] **P1.06 — F-26/F-48 Evidence-Dateigrenzen.** src/evidence-bundle.ts: erlaubte Roots, echte Pfadidentität, Symlinks/Junctions/Reparse Points, TOCTOU soweit mit Plattform-APIs möglich; begrenzte Dateigröße/Anzahl/JSON-Tiefe, keine Teil-Dateien nach Fehlern, sichere atomare Ausgabe. Verbleibende Windows-API-Grenzen offen dokumentieren. DoD: Tests ausschließlich im temp-Verzeichnis, keine unerlaubten Reads/Writes, klare typed errors.
- [x] **P1.07 — F-31 HOL Guard.** src/dap/hol-guard-policy.ts und scripts/hol-guard-dap-policy.py: Array-Key-Kontext bei Sanitization erhalten, unnötige Doppelhashes nur bei äquivalenter Policy reduzieren, Timeout, malformed response und Policy-Prozessfehler fail-closed. DoD: keine neue Allow-Entscheidung für bisher blockierte Actions; Security-Regressionen grün.
- [x] **P1.08 — F-36/42/43/44/46 sicherheitsnahe Vertragsfälle.** LLDB-Dump-Quoting mit realen Adapter-Formaten verifizieren; Dump-Open ersetzt keine fremde Session still; Child-ID validieren; parallele Differential-Operationen bei Teilfehler abbrechen/aufräumen; Remote-Endpunkt-Eingaben vollständig validieren. SUSPECTED-Fälle zuerst nachstellen. DoD: ungültige Eingaben verändern weder Prozess noch Session; Tests für normale Pfade und Fehler.
- [x] **P1.09 — Policy-Matrix vollständig.** src/security-profile.ts, remote-endpoint.ts, dap/request-policy.ts, guarded-session.ts, tools/tool-annotations.ts und Registrierungen prüfen. Alle Tools gegen inspect/local-debug/advanced × agent/forensics/full, inspect-only, HOL Guard und Child-Opt-in testen. Keine Annahme, dass MCP annotations eine Autorisierung ersetzen. DoD: denied Actions erreichen den Adapter nicht; lokale/remote Grenzen erhalten.
- [x] **P1.10 — DAP-Transport und Abbruch.** src/dap/connection.ts, operation-context.ts, session.ts, session-registry.ts: partial/coalesced frames, UTF-8 byte length, malformed/oversize frame, duplicate/late responses, unerwartete Events, Backpressure, Abort, Prozess-Exit, Socket-/Pipe-Fehler, gleichzeitige Sessions testen. DoD: genau ein Abschluss pro Request, keine unhandledRejection, begrenzte Pending-Queues, deterministische Cleanup.
- [x] **P1.11 — F-23/F-32/F-34 Ressourcen-/Timeout-Verträge.** closeAll-Ergebnisse sichtbar machen, finite positive requestTimeoutMs validieren, rr/rr-replay probe error und bounded stop/exit behandeln. Absolute Deadline weiterreichen statt verschachtelt neue volle Timeouts zu vergeben. DoD: timeout/cancel/disconnect beendet alle owned Ressourcen innerhalb dokumentierter Frist.
- [x] **P1.12 — Deep-Security-Review.** Abhängigkeiten und Lockfile, Adapter spawn (argument arrays, env), Pfad-/Command-Grenzen, symbol resolver, evidence/logging, MCP JSON schemas, Remote-Allowlist, CI secrets prüfen. Nur sichere kontrollierte Fixtures. DoD: Befunde mit Severity/Repro/Fix/Test; keine offenen kritischen/hohen Befunde für RC; keine unbegründeten automatischen npm audit fix --force Änderungen.

## P2 — Audit vollständig schließen und Debugger-Robustheit

- [x] **P2.01 — F-17/F-33/F-35 Adapter-Erkennung.** Explizit falsche Symbol-Tool-Pfade mit verständlichem Fehler oder dokumentiertem Fallback behandeln; lldb/codelldb Not-Found als DapError konsistent; GDB-Versionen korrekt auslesen. Tests für fehlende Tools, Pfade mit Leerzeichen, Versionstexte und unsupported capabilities.
- [x] **P2.02 — F-20/F-25/F-27/F-28 Evidence/Doku.** SARIF informationUri auf Maintainer-Repo, BigInt/circular values kontrolliert serialisieren oder typed reject, generierte SARIF-Dateien ignorieren, Runtime-Modulzahl aus Build-Inventar abgleichen. DoD: Package/Doku-Checks grün, keine vertraulichen Artefakte in Git.
- [x] **P2.03 — F-24/F-41/F-45 Tool-Annotations.** Evidence-Export/Import und Session-List vs mutierende Aktionen, LLDB launch/attach klassifizieren; bei gemischten Aktionen konservative Annotation oder kompatible optionale Trennung. Alle registrierten Tools gegen Matrix und Verhalten testen.
- [x] **P2.04 — F-30/F-47 Diagnosequalität.** Nicht-Objekt-Exception-Daten sicher normalisieren; Registeraufnahme unabhängig von Local-Anzahl nach Budget priorisieren; für Nicht-Crash-Stops korrekte Stop-Gründe statt erfundener Hypothesen. DoD: strukturierte Evidenz, unknown klar erkennbar, Snapshot-Budgets eingehalten.
- [x] **P2.05 — F-37/F-38/F-39/F-40 Laufzeit-Workflows.** Target-Exit bei Progress Probe als terminalen Zustand abbilden; ausgelassene Threads und Truncation ausweisen; reverse lifetime timeline auf gemeinsame Deadline begrenzen; Threadwechsel bei Value Tracing prüfen und eindeutig behandeln. DoD: partielle Resultate mit Grund, keine stillen Datenverluste, Cancel-Tests.
- [ ] **P2.06 — Auditabschluss F-1–F-48.** Vorherige Fix-Commits, P1/P2-Arbeit und F-29 zusammenführen. Jede ID braucht Commit+Test, nachvollziehbare Nicht-Reproduzierbarkeit oder konkreten BLOCKED-Eintrag. Separater Re-Audit mit frischem Blick auf src/dap, src/tools, src/adapters und diagnostics. DoD: keine IDs fehlen, keine P1/P2-Risiken ungeklärt.
- [x] **P2.07 — Session-Isolation / Concurrency.** Mehrere parallel aktive Sessions, default routing, explizite sessionId, per-session locking, detach vs terminate, child adoption, reset/close und gleichzeitige read/mutate-Aufrufe. Tests für Cross-Session-Isolation, FIFO/Deadlock, fail-fast lock cancellation. DoD: kein fremder Session-State verändert.
- [x] **P2.08 — Adapter-Capabilities und Fallbacks.** launch/attach/configurationDone Reihenfolge, Breakpoint-Familien, Memory/Disassembly, ExceptionInfo, reverse, loaded modules. Nicht unterstützte Capabilities als solche melden, keine Endlosschleifen oder falschen Success. Pro Adapter dokumentierte Feature-Matrix; Fake-Fixtures und reale Adapter getrennt.
- [x] **P2.09 — Evidence-first und Diagnose-Richtigkeit.** Eigene Fixtures für Nullpointer, Out-of-bounds, UAF (sanitizer falls verfügbar), Assertion, Deadlock, Busy Loop, Thread-Hang und abweichenden Run. Hypothesen nach Evidenz bewerten, bestätigte Ursache von Vermutung trennen. DoD: bekannte Ground Truth in Tests, keine erfundenen Frames/Variablen, originale Repro nach Fix.
- [x] **P2.10 — Stress und Failure Injection.** Bestehende adapter-failure-stress, dap-fuzz, session-stress und session-concurrency-regression ausbauen: deterministische Seeds, 100+ kontrollierte Lebenszyklen bzw. passende Last, fehlerhafte Adapter-Frames und Abbrüche. Peak-RSS, offene Handles, PIDs und Zeit erfassen; keine Systemprozesse beenden. DoD: keine wachsende Ressourcenretention, kein Hang, reproducible seed.

## P3 — Qwen Code, MCP-Kompatibilität, native Validierung und Performance

- [x] **P3.01 — Qwen-Extension E2E.** qwen-extension.json, npm-Tarball und GitHub-Installationsform in isoliertem Qwen-Profil prüfen; ${extensionPath}-Auflösung, CWD, Windows-Pfade mit Leerzeichen, Upgrade, Restart, Entfernung. Aktuelle lokale CLI-Version und Hilfe zuerst lesen. DoD: Qwen erkennt MCP und nativen Skill; debug_status erfolgreich via echtem Client, keine globale Nutzerkonfiguration überschrieben.
- [x] **P3.02 — Skill native-runtime-debug optimieren.** skills/native-runtime-debug/: klare Auswahl der 18 Agent-Tools, kurze decision trees Crash/Hang/Dump/Compare/Writer, strukturierte Evidenz vor Änderung, Stop-Gründe/Timeouts, kleinster Fix und Repro. Keine Annahmen über Debugger-Installation. DoD: Skill-Links/Toolnamen entsprechen tatsächlichem tools/list; keine unnötigen Token-Blöcke.
- [x] **P3.03 — Agent-Toolset und MCP-Schema.** src/toolset.ts, server.ts und Registrierungen: 18 default-Tools erhalten, forensics/full exakt inventarisieren, keine doppelten Namen, präzise Zod-Schemas/Descriptions/annotations, konsistente Errors und kompatible strukturierte Resultate. Tests für initialize, tools/list, tools/call, falsche Parameter, unbekannte Tools, Cancel und Shutdown. DoD: bestehende Clients weiterhin kompatibel.
- [x] **P3.04 — Fehlerdiagnosen und Auto-Discovery.** Adapter-/Symbol-Doctor, PATH und explizite Adapterpfade; actionable Errors für fehlende Adapter, unsupported capabilities, keine Symbole, falsche Architektur, Timeout und Policy denied. Nur autorisierte Tool-Suche; keine automatische Installation oder Netzverbindung. DoD: Fixture-Tests plus lokaler Smoke-Test.
- [x] **P3.05 — Qwen-Modell-gesteuerter Offline-/Local-E2E.** Wenn ein freigegebener lokaler Qwen-Endpunkt vorhanden ist, mit isolierter CLI-Konfiguration eine eigene C++-Crash-/Hang-Fixture diagnostizieren lassen. Keine Zugangsdaten auslesen, keine fremden Prozesse, keine kostenpflichtige API. Strukturierten Tooltrace prüfen: tatsächlicher Aufruf, Erfolg, Diagnose, Repro; Prosa allein zählt nicht. Offline Trace-Verifier separat grün. Falls lokale Inferenz nicht verfügbar: BLOCKED, nicht simuliert als echt melden.
- [x] **P3.06 — Multi-Client-Kompatibilität.** test:clients und client-cli.yml prüfen: echte CLI-Registrierung/Handshake vs Mock-Identitäten klar unterscheiden. Qwen Code, Claude Code, Codex CLI, Gemini CLI; Cursor/VS Code-Konfigurationen gegen Beispiele validieren, echte Ausführung nur falls verfügbar. Versionen und Unterstützungsgrad dokumentieren.
- [x] **P3.07 — Issue #68: authentifizierte Modell-E2E.** Bestehenden Trace-Verifier, preflight scripts/check-auth-e2e-cli-flags.mjs und workflow authenticated-client-e2e.yml prüfen, offline testen. Paid Claude/Codex nur bei expliziter Freigabe, Environment-Reviewer und vorhandenen Secrets. Kein Secret in Chat/Logs. DoD: Offline-Nachweis + bei Freigabe echte Workflow-URL; andernfalls offen/deferred, Issue nicht fälschlich schließen.
- [x] **P3.08 — Windows native E2E.** CodeLLDB und verfügbare LLVM/GDB-Adapter auf Windows mit eigener kompilierten Fixture: Launch, Breakpoints, Crash, Stack, Locals, Exception, Disconnect, Minidump. Sonderpfade (Leerzeichen, Unicode, Drive, UNC sofern verfügbar). DoD: echte Adapter-/Compiler-Versionen, Logs redigiert, Tests getrennt nach pass/fail/skip.
- [x] **P3.09 — Linux/macOS native E2E.** Vorhandene native-debug, macos-native, postmortem Workflows gegen GDB DAP/LLDB DAP/CodeLLDB prüfen; Core-Dump und Debug-Symbole, ASLR, Source Mapping. Linux rr nur wenn unterstützt, mit dokumentiertem Skip auf ungeeignetem Host. DoD: CI oder reale Runner-Nachweise; Windows-Fakes nicht als Linux/macOS-Beleg.
- [x] **P3.10 — Remote Debugging / Postmortem.** integration/remote-gdb.mjs, postmortem.mjs, windows-minidump.mjs: eigene Loopback-Fixtures, Allowlist fail-closed, Disconnect räumt auf, Postmortem verbietet live-mutating operations. Kein externer unautorisierter Host. DoD: positive/negative E2E und klare Capabilities.
- [ ] **P3.11 — Token- und Ausgabe-Budget.** src/tools/agent-output.ts, snapshots, hang/trace/report: deterministische Größenlimits, Priorisierung wichtiger Frames/Threads, Truncation-/Omission-Metadaten, keine stille Entfernung entscheidender Evidenz. Vergleich gleicher Fixtures: JSON-Bytes, optional tatsächliche Modell-Token, MCP-Aufrufzahl, Diagnoseerfolg. DoD: bestehende Schemas kompatibel; keine schlechtere Ground-Truth-Qualität.
- [ ] **P3.12 — Transport-Benchmark und Profiling.** benchmark/dap-transport.mjs erweitern: Warmup, mindestens 5 Wiederholungen, definierte Lasten/Framegrößen, p50/p95/p99, Throughput, CPU/RSS, Timeout-/Fehlerquote. Baseline-SHA vs RC auf gleichem Host/Node; isolierte Worktrees. Vorschlagsziel: keine >10 % stabile Verschlechterung bei repräsentativer Last ohne Begründung; Gewinne nur gemessen behaupten.
- [ ] **P3.13 — End-to-End Workflow-Benchmark.** Gleiche Crash/Hang/Dump/Compare-Fixtures für cold/warm start, time-to-first-evidence, Gesamtzeit, Toolcalls, Payload-Größe, Abbrüche, Diagnose-/Repro-Erfolgsquote. Reale Adapter von synthetischen trennen; Modell-Latenz von Bridge-Latenz trennen. DoD: maschinenlesbare Messdaten + kompakte Vorher/Nachher-Tabelle.
- [ ] **P3.14 — Performance nur evidenzbasiert optimieren.** Hotspots aus Profiling (Parser, Buffering, Event-Ring, JSON, symbol probing, Snapshot-Aufbereitung) priorisieren. Begrenzte Caches mit Invalidierung bei Session-/Target-Wechsel; keine Optimierung auf Kosten der Policy oder Korrektheit. Jede Änderung separat benchmarken, nicht reproduzierbare Gewinne verwerfen.
- [ ] **P3.15 — Coverage und Typqualität.** Reale Runtime-Pfade statt trivialer Smoke-Tests; zunächst Ziel 70/76/80 nach stabilen Messungen, später 80 %+ Zeilen als Entwicklungsziel. Aktuelle 68/74/79 niemals absenken. TypeScript strict ohne ts-nocheck, ungezielte any-Casts oder suppressions. DoD: Coverage-Delta pro Modul, begründete Restlücken, check:types und check:strict-budget grün.
- [ ] **P3.16 — Dokumentation / Agent-Kontext aktualisieren.** README, QWEN.md, docs/README.md, toolsets, Security/HOL Guard, Windows/Linux/macOS, Remote, Postmortem, Client-Guides und Beispielkonfigurationen auf reale Features synchronisieren. Öffentliche Doku Englisch; internes Arbeitsjournal Deutsch möglich. Keine falschen Versions-/Testclaims, keine lokalen Nutzerdaten. DoD: check:docs, installierte Paketdoku und Beispiele geprüft.

## P4 — CI, Packaging und Release Candidate v0.20.0

- [ ] **P4.01 — CI härten und vollständig prüfen.** ci.yml und alle vorhandenen Workflows lesen; Ubuntu/Windows × Node 20/22/24, Coverage, native, remote, postmortem, minidump, macOS, client-cli, CodeQL. Pinning, least privilege, timeouts, saubere Artefakte, keine PR-Secrets. Nur bestehende oder klar begründete neue Jobs. DoD: alle obligatorischen Jobs grün; externe/nicht verfügbare Jobs separat.
- [ ] **P4.02 — Abhängigkeiten und Dependabot.** Historische PRs #77/#78/#79 sind nur Hinweise aus alter Roadmap, aktuellen Status zuerst ermitteln. Lockfile-Integrität, Node-Kompatibilität, SDK-Schema, TypeScript und Security-Advisories prüfen. Bumps einzeln, keine blinden Major-Updates; offline/fehlender Netzwerkzugriff dokumentieren. Keine Remote-Merges ohne Freigabe.
- [ ] **P4.03 — Reproduzierbares Build und Paket.** npm run build zweimal, git diff --exit-code -- dist src auf Commit mit generierten Dateien, LF/CRLF prüfen. npm run check:pack und npm pack in temp; Tarball installieren und node dist/index.js --help/--version sowie MCP-Handshake aus installierter Kopie. Keine Dumps, Secrets oder lokalen .qwen-Konfigs im npm-Paket.
- [ ] **P4.04 — Versions- und Release-Metadaten.** v0.20.0 lokal vorbereiten: package.json, package-lock.json, qwen-extension.json, server.json (alle Versionsfelder), src/version.ts-Verhalten, CHANGELOG.md, RELEASE-0.20.0.md. Version aus einer Quelle konsistent halten. Änderungen seit v0.19.4 sachlich beschreiben; Features, Fixes, Security und Breaking Changes explizit.
- [ ] **P4.05 — Finaler unabhängiger Review.** Alle P0–P4-Diffs gegen Baseline, Auditmatrix und Security-Policy durchgehen; gezielt Regressionen suchen, keine Selbstbestätigung nur anhand grünem Build. Alle Test-Gates mit Release-Metadaten erneut ausführen. DoD: Exit-Codes, Matrix, Messdaten, keine offenen Blocker, keine fremden Änderungen im Commit.
- [ ] **P4.06 — RC-Abnahmebericht.** ROADMAP-PROGRESS.md vervollständigen; Commit-SHAs, Audit-48-Abdeckung, Testanzahl, Coverage, reale Adaptermatrix, Qwen-Tooltraces, Benchmark-Delta und offene externe Freigaben. Lokal committen nach Review; kein Push/Tag/Publish ohne separate Zustimmung. DoD: maintainer kann Release anhand der Belege entscheiden.
- [ ] **P4.07 — Veröffentlichung (separates Freigabegate).** Erst nach expliziter Maintainer-Freigabe: Branch/PR und CI verifizieren, Tag v0.20.0 erstellen, vorhandenen Release-Workflow mit OIDC Trusted Publishing ausführen, npm und MCP-Registry-Version verifizieren, GitHub-Release/Installationshinweise synchronisieren. Nach Publish saubere Installation des veröffentlichten Artefakts smoke-testen. Ohne Freigabe BLOCKED/awaiting approval; RC ist dadurch nicht automatisch veröffentlicht.

## P5 — Backlog v0.21.x+ (nicht blind mit v0.20.0 vermischen)

Für jede neue Funktion vor Implementation eine kurze Design-Notiz, Security-/Kompatibilitätsreview, Testplan und messbare Akzeptanzkriterien. Nur nach P4-RC-Abnahme in einem eigenen Branch bearbeiten.

- [ ] **P5.01 — Erweiterter Debugger-Support.** WinDbg/CDB/Postmortem-Alternativen nur nach Prüfung auf echte DAP-Kompatibilität, Lizenz/Verfügbarkeit und isolierte Fixture-Tests. Kein ungeprüfter Shell-Wrapper als DAP-Adapter.
- [ ] **P5.02 — Portable Projektprofile.** Optionaler, versionierter Debug-Config-Import (z. B. launch.json-Subset) mit striktem Schema, expliziter Auswahl, sicheren Defaults und ohne automatische Befehlsausführung. DoD: gültige Windows/Linux/macOS-Configs und sichere Ablehnung unbekannter Felder.
- [ ] **P5.03 — Build-/Debug-Workflow für CMake, Ninja, MSVC.** Reproduzierbare Rezepte für Debug-Symbole, Release-with-debug-info und Sanitizer, optionaler explizit autorisierter Build/Verify-Schritt. Keine versteckten Build- oder Install-Aktionen durch Inspektions-Tools.
- [ ] **P5.04 — Erweiterte Runtime-Diagnose.** Verbesserte Thread-/Lock-Wait-Graphen, Crash-Familien, Lifetime-/Writer-Evidence und differential snapshots mit Ground Truth. Unsicherheit, partielle Daten, unsupported adapter capabilities transparent ausgeben.
- [ ] **P5.05 — Evidence-Schema und sichere Wiederverwendung.** Versionierte Evidence-Bundles, portable relative Source-Referenzen, reproduzierbare Diagnosen und datensparsame Exporte; keine automatische Übertragung von Dumps oder Memory an Dritte. Kompatible Migration alter Bundles.
- [ ] **P5.06 — Agent-Evaluation-Suite.** Reproduzierbarer lokaler Benchmark für Qwen und andere genehmigte Modelle, gleiche Fixtures/Tool-Tiers, Diagnosegenauigkeit, Repro-Fix-Rate, Toolcalls, Tokenbedarf, Fehlaktionen, Laufzeit. Keine Modelle oder Anbieter ungefragt kostenpflichtig aufrufen.
- [ ] **P5.07 — Observability und Adapter-Health.** Optionale redigierte lokale Metriken für Requests, Timeouts, Session-Zahl und Ressourcenverbrauch, Diagnoseexport opt-in. Kein Telemetrieversand standardmäßig.
- [ ] **P5.08 — Langfristige Wartung.** Coverage Richtung 80 %+ Zeilen auf relevanten Pfaden, periodischer Deep-Audit, SDK-/Node-Matrix aktualisieren, öffentliche API-/Tool-Schema-Diffs und Changelog-Automation. Reproduzierbare Backward-Compatibility-Fixtures.

## Verifikationskommandos

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm run test:coverage
npm run test:clients
npm run check:pack
npm run bench:transport
node dist/index.js --help
node dist/index.js --version
node --test test/authenticated-client-trace.test.mjs
git diff --check
git diff --exit-code -- dist src
git status --short --branch
```

Der letzte Build-Drift-Test setzt voraus, dass die beabsichtigten Source-/Build-Änderungen bereits gemeinsam committet sind. Bei uncommitteten beabsichtigten Änderungen stattdessen den zweiten Build gegen den ersten vergleichen. Native Tests nach Voraussetzungen in integration/README.md und den Workflow-Dateien aufrufen; keine Kommandos raten. Kein Test-Timeout einfach erhöhen, bevor die Ursache verstanden ist.

## Abnahmematrix

| Bereich | Pflichtnachweis |
|---|---|
| Audit | F-1–F-48 einzeln bewertet, alle Release-Blocker behoben |
| Build | strict TypeScript, Source/Dist synchron, tarball installierbar |
| Unit/Regression | 100 % der ausgeführten Pflicht-Tests grün, Anzahl und Exit-Code dokumentiert |
| Coverage | mindestens bestehende 68/74/79; höhere Floors erst nach stabilen Messungen |
| Security | Policy-Matrix, Redaction, Pfad-/Evidence-Grenzen, keine offenen kritischen/hohen Befunde |
| Native Debugger | Windows + Linux reale Fixtures, macOS/rr/Remote nach unterstütztem Matrix-Umfang |
| Qwen/MCP | Extension, Skill, echter Client-Handshake, strukturierter Tooltrace; Modell-E2E getrennt |
| Performance | gleicher Host/Build-Setup, p50/p95/p99, RSS, Payload, Diagnosequalität, keine unbegründeten Regressionen |
| Release | Version/Changelog/Registry-Metadaten konsistent; CI und Freigabe vor Veröffentlichung |

## Abschlussbericht-Template

- Baseline-SHA / Arbeitsbranch / RC-SHA:
- Aufgaben erledigt / offen / blockiert (P0–P4 separat; P5 separat):
- Audit-Findings geschlossen / nicht zutreffend / offen (von 48):
- Testanzahl, Coverage, CI-Links, reale Adapter-/Client-Versionen:
- Benchmark Baseline → RC, Messbedingungen und Wiederholungen:
- Security- und Kompatibilitätsrisiken:
- Commit-Liste:
- Release-Status: lokal vorbereitet / CI verifiziert / freigegeben / veröffentlicht:
- Nächste konkrete Aktion:

**Startanweisung:** Arbeite jetzt P0.01–P0.05 ab, aktualisiere das Journal und fahre selbstständig mit P1 fort. Priorisiere Korrektheit und Security vor Geschwindigkeit oder neuen Features. Stoppe vor externen Freigabeschritten, nicht vor unabhängig lösbaren Aufgaben.
