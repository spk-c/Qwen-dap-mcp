---
name: deep-audit-runbook
description: Lauf-Runbook für den kompletten Deep-Bug-Check des Qwen-dap-mcp-Repos — Auditumfang, verifizierte Baseline-Befehle, Windows-/Build-Fallen und Report-Konventionen.
source: auto-skill
extracted_at: '2026-11-28T14:30:00.000Z'
---

# Deep Audit Runbook (Qwen-dap-mcp)

Das Audit-Protokoll (P0–P3 + CONFIRMED/SUSPECTED, Pflichtfelder pro Finding, feste Report-Sektionen) steht in der User-Memory „Deep-Audit-Protokoll“. Dieses Runbook deckt die Ausführungsdetails ab, die beim tatsächlichen Audit 2026-11-04 empirisch aufgefallen sind.

## Auditumfang („alle First-Party-Quellen“)

- 52 TypeScript-Module unter `src/` (`dap/`, `adapters/`, `diagnostics/`, `tools/`, Root) — Anzahl per Rekursions-Walk verifizieren, nicht aus dem Build-Output verbatim kopieren.
- 23 Testdateien `test/*.mjs`, `scripts/build.mjs` + `scripts/check-*.mjs`, `scripts/hol-guard-dap-policy.py`, `benchmark/dap-transport.mjs`.
- Konfiguration: `package.json`, `tsconfig.json`, `.gitignore`, `.gitattributes`, `server.json`, `qwen-extension.json`.
- Die 52 gemirrten `src/**/*.js`-Dateien und `dist/` sind **generiert** (1:1-Mirror der `.ts`, Anzahl wird von `scripts/build.mjs` erzwungen) — die `.ts` auditieren, die `.js` als Mirror behandeln.

## Baseline-Befehle (in dieser Reihenfolge)

1. **Zuerst** `npm ci --no-audit --no-fund` — `node_modules` kann zwischen Sitzungen unvollständig sein (beobachtet: fehlendes `typescript` brach `npm run build` mit `MODULE_NOT_FOUND`).
2. `npm run check` = build + check:types + check:strict-budget + `node --test` + check:docs + check:package. Exit 0 = komplettes Gate grün.
3. `npm run test:coverage` — Schwellen: lines 68, functions 74, branches 79.
   - **Fallen:** Die Spalten der Node-Coverage-Tabelle heißen `line % | branch % | funcs %` — **nicht** in der Flag-Reihenfolge aus package.json. Immer die Header-Zeile lesen, bevor man die Gesamtzeile interpretiert.
   - Run 2026-11-28: pass **206**, fail **0**, skipped **4**; lines **70.47 %** / branches **81.47 %** / functions **77.74 %** — alle Schwellen erfüllt, Exit 0. 4 skipped Tests sind im Baseline-Gate üblich (Doku im selben Report führen).
   - Run 2026-11-04 (Legacy): pass 192, 0 skip; lines 70.14 / branches 81.12 / functions 77.33.
4. `npm run bench:transport` — synthetischer DAP-Frame-Parser-Benchmark (1000 Iterationen, p50/p95/RSS) für die Performance-Sektion des Reports. Run 2026-11-28: p50 ≈ **2,8 µs** / p95 ≈ **7,2 µs** / RSS ≈ **59,7 MB**.

## Agent-Strategie: foreground statt background

- **Background-Agents brechen auf dieser Maschine ab** (Run 2026-11-28: 6 von 6 `general-purpose` background-Agents scheiterten mit `400 prepared prompt exceeds Engine max_context 196608` — lokale Modell-Engine auf `http://127.0.0.1:8082/v1`, inkling2-…). Kein Prompt-Fix hilft; es ist eine Engine-Limit von *background*-Execution.
- **Lösung:** Nur **foreground** `Explore`-Agents (die funktionieren und liefern detaillierte, datei:Zeile-Befunde zurück). Parallel laufen lassen, falls sinnvoll — aber foreground.
- Diagnose-Heuristik: `meta.json` der Background-Agents zeigt `lastError` mit `"400 prepared prompt exceeds Engine max_context 196608"` — kein Prompt-Problem, kein Re-Try lohnen.

## Untracked Junk Files im Repo-Root

Im Audit-Root liegen gelegentlich zufällig angelegte Dateien (z. B. `$null`, `console.log('version.ts`, `{`, `(i+1)+'`, `!forensicsSet.has(x)).sort().join('`) — Folge von Shell-Quoting-Fehlern. Sie verunreinigen `git status`, sind aber **keine** Code-Änderungen.

- Nicht löschen ohne ausdrückliche Anweisung; im Report als P3-Befund (Repo-Hygiene) melden.
- Untracked-Datei-Liste: `git ls-files --others --exclude-standard` (nicht `git status --porcelain` — das listet auch die 102 EOL-Churn-Files).

## Windows-Shell-Fallen

- Repo-Shell ist cmd.exe: **kein** `head`/`tail`/bash-Pipes. `git diff <file>` direkt aufrufen, `findstr` nutzen oder PowerShell.
- PowerShell-Zeilenfortsetzung ist Backtick, nicht `\`.

## Build-Nebenwirkung: Mirror-`.js`-Zeilenendungen

`npm run build` schreibt alle 51 `src/**/*.js`-Mirrors + `dist/` mit LF neu. Auf dieser Maschine (`.gitattributes` `text=auto`, CRLF-Checkout) meldet `git status` danach ~102 modifizierte Dateien — rein Zeilenendungen.

- **Echte Änderungen von EOL-Churn trennen (Fix-Phase):** `git diff --numstat` (ganzer Working Tree vs. Index) listet NUR Dateien mit echtem Content-Diff — die Autorität, um die ~102 rein-EOL-Mirrors von echten Edits zu unterscheiden. `git status --porcelain` zeigt nach einem Fix-Lauf dagegen ~130 modifizierte. Pro-Datei-Check: `git diff --numstat -- <datei>` leer = nur EOL. (Fix-Run 2026-11-04: status ~130, `git diff --numstat` = genau 25 reale Änderungen.)
- Vor dem Schluss „nur EOL" normalisiert prüfen: `git diff HEAD -- <datei>` zeigt dafür leer (Git normalisiert per `text=auto`).
- Restore `git checkout -- src dist` **nur** im Audit-Fall OHNE Codeänderung (damit der Tree nur die Report-Datei enthält). Nach echten Edits haben die regenerierten Mirrors echten Content-Diff → **behalten**, NICHT blind zurückdrehen.
- Abschlussverifikation: `git status --porcelain` → Audit: nur `?? docs/<report>.md`. Fix: die echten `.ts`/`.js`/Test-/Script-Änderungen + neue `??`-Dateien. Commit erst auf explizite Anweisung (Memory „Commit nur auf explizite Anfrage").

## Report-Konventionen

- Deutsch, Datei `docs/bug-audit-<YYYY-MM-DD>.md`, **uncommitted** (keine Codeänderungen, kein Commit ohne explizite Anweisung).
- Feste Sektionen: Executive Summary, Findings Summary, Detailed Findings, Feature-Verification Matrix, Memory & Thread-Safety Report, SDK-Kompatibilität, Build & Test Results, Performance, empfohlene Fix-Order, Review Coverage.
- Jedes Finding: Schweregrad, Datei:Zeile, Ursache, Trigger, erwartet vs. tatsächlich, Auswirkung, Repro, zitierte Code-Evidenz, empfohlener Fix, Regressionstest.
- Kandidaten-Findings vor dem Zitieren die exakten Zeilen erneut lesen (Zeilennummern verschieben sich zwischen Sitzungen).
