// Run installed language server JS entry points without Windows .cmd shims.

import { existsSync } from 'node:fs';

import { homedir } from 'node:os';

import { join } from 'node:path';

import { pathToFileURL } from 'node:url';

const prefix = process.env.QWEN_LSP_HOME || (process.platform === 'win32'

  ? 'C:/tools/qwen-language-servers'

  : join(homedir(), '.local', 'share', 'qwen-language-servers'));

const entries = {

  python: 'pyright/langserver.index.js',

  yaml: 'yaml-language-server/bin/yaml-language-server',

  json: 'vscode-langservers-extracted/bin/vscode-json-language-server',

  bash: 'bash-language-server/out/cli.js',

};

const [name, ...args] = process.argv.slice(2);

if (!Object.hasOwn(entries, name)) throw new Error('Unknown language server: ' + name);

const entry = join(prefix, 'node_modules', entries[name]);

if (!existsSync(entry)) throw new Error('Missing language server: ' + entry + '; see docs/lsp-setup.md');

process.argv = [process.execPath, entry, ...args];

const mod = await import(pathToFileURL(entry).href);
if (name === 'bash') mod.runCli();

