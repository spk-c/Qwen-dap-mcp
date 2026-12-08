# Native LSP for Qwen Code

This repository declares six language servers in its root `.lsp.json`. These are development tools, not runtime dependencies of qwen-dap-mcp. The TypeScript server is the project's own TypeScript 7 compiler in LSP mode; do not install a second TypeScript server for this workspace.

## Windows

- Node.js and the project dependencies (`npm ci` in the repository).
- LLVM clangd and clang++ on PATH; Windows SDK and MSVC C++ headers for the two native fixtures.
- Python 3 for the optional protocol smoke tests.
- ShellCheck on PATH (for Bash diagnostics).

The default shared external server directory on Windows is `C:/tools/qwen-language-servers`. Install the tested versions if missing:

```powershell
npm install --prefix C:/tools/qwen-language-servers --no-audit --no-fund --ignore-scripts --save-exact pyright@1.1.414 yaml-language-server@2.0.0 vscode-langservers-extracted@4.10.0 bash-language-server@5.8.1
winget install --id koalaman.shellcheck --exact
node scripts/setup-lsp.mjs
python scripts/check-lsp.py
```

The generated compile database includes the native C++ and Windows minidump fixtures with C++17 and locally detected Windows SDK include directories. It does not change compilation in CI. If needed, set WindowsSDKVersion or CXX (a GNU-compatible driver). The generator requires SDK headers, not only a directory named after an SDK version.

## Linux

Install Node.js, Python 3, a GNU-compatible C++ compiler, clangd, and ShellCheck using your distro's packages. For Debian/Ubuntu, for example:

```sh
sudo apt install clangd clang g++ python3 shellcheck
npm ci
npm install --prefix "$HOME/.local/share/qwen-language-servers" --no-audit --no-fund --ignore-scripts --save-exact pyright@1.1.414 yaml-language-server@2.0.0 vscode-langservers-extracted@4.10.0 bash-language-server@5.8.1
node scripts/setup-lsp.mjs
python3 scripts/check-lsp.py
```

The same `.lsp.json` works without Windows-specific commands. The generated database on Linux contains only native-debug.cpp: windows-minidump.cpp is deliberately Windows-only. Do not copy Windows node_modules or compile_commands.json to Linux; install native dependencies and regenerate locally. Use QWEN_LSP_HOME to override the external server directory on either OS.

## Enable in Qwen Code

The user-level Qwen settings must have `tools.lspEnabled: true`, with folder trust enabled and this specific repository explicitly trusted. Do not set trustRequired:false, disable trust globally, or trust a parent directory merely to start LSP. See [Qwen LSP documentation](https://qwenlm.github.io/qwen-code-docs/en/users/features/lsp/). Start Qwen Code from the repository root, restart any running session after editing configuration, and use /lsp to inspect server readiness.

## Resource use

TypeScript 7 uses the project's existing tsconfig (strict source inclusion, dist and node_modules excluded as roots). Python uses open-files-only diagnostics. clangd has two background-index jobs and uses the local database rather than indexing unrelated native projects. Bash scanning is limited to scripts; JSON/YAML remote schema downloading is disabled. Markdown, TOML and SVG are documentation/config assets and intentionally do not start extra servers. This repository has no CUDA source. Do not add a CUDA toolchain or duplicate JavaScript server. For very large unrelated repositories, use their actual project configuration and build-generated compilation database instead of copying this fixture database.

## Verification

Run `python scripts/check-lsp.py` (Windows) or `python3 scripts/check-lsp.py` (Linux) from the root. Tests communicate directly with the commands declared in .lsp.json. They exercise definition/references for TypeScript, JavaScript, C++ and Python and inject syntax/type errors into unsaved LSP document buffers for all six servers. They do not execute the fixture, alter the source files, or invoke an AI model.

Windows verification on 2026-12-08: all six server initializations and diagnostic tests passed, with definition/reference results for TypeScript, JavaScript, C++ and Python. clangd --check on windows-minidump.cpp passed with zero errors. Linux setup is portable by design but has not been executed on a Linux host. The direct protocol test is not a substitute for testing the full interactive Qwen session after restart.

Treat compilation databases, cache directories, and local backups as machine-specific; do not commit them. Do not modify the existing build configuration just to make LSP green.
