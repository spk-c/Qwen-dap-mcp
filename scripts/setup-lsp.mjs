// Generate a local compilation database for the two native integration fixtures.

// Does not compile, install software, modify tsconfig or change any CI build flags.

import { existsSync, readdirSync, writeFileSync } from 'node:fs';

import { dirname, join, resolve } from 'node:path';

import { fileURLToPath } from 'node:url';

import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const windows = process.platform === 'win32';

const compiler = process.env.CXX || (windows ? 'clang++' : 'c++');

const check = spawnSync(compiler, ['--version'], {encoding:'utf8'});

if (check.status !== 0) throw new Error('C++ compiler not available: ' + compiler);

const args = ['-std=c++17','-g','-O0'];

if (windows) {

  const sdkRoot = join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Windows Kits', '10', 'Include');

  const versions = existsSync(sdkRoot) ? readdirSync(sdkRoot).filter(v => /^10\./.test(v) && ['ucrt','um','shared'].every(d=>existsSync(join(sdkRoot,v,d)))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})) : [];

  const sdk = process.env.WindowsSDKVersion?.replace(/[\\/]+$/, '') || versions.at(-1);

  if (!sdk || !['ucrt','um','shared'].every(d=>existsSync(join(sdkRoot,sdk,d)))) throw new Error('Windows SDK include folders not found; install Windows SDK or set WindowsSDKVersion');

  for (const dir of ['ucrt','shared','um','winrt']) if (existsSync(join(sdkRoot,sdk,dir))) args.push('-isystem',join(sdkRoot,sdk,dir));

}

const files = ['native-debug.cpp', ...(windows ? ['windows-minidump.cpp'] : [])];

const entries = files.map(name => {

  const file=join(root,'integration','fixture',name);

  return {directory:root,file,arguments:[compiler,...args,'-c',file]};

});

writeFileSync(join(root,'compile_commands.json'),JSON.stringify(entries,null,2)+'\n');

console.log('Generated compile_commands.json: '+entries.length+' fixture(s)');

