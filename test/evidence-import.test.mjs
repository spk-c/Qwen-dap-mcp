import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readdirSync,symlinkSync,lstatSync,mkdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {exportEvidenceBundle,importEvidenceBundle,buildSarif,renderEvidenceMarkdown} from '../src/evidence-bundle.js';
test('imports only dedicated bounded structured evidence files', () => {
  const dir=mkdtempSync(join(tmpdir(),'qwen-evidence-'));
  try {
    const unrelated=join(dir,'credentials.json');
    writeFileSync(unrelated,JSON.stringify({private:'do not reveal'}));
    assert.throws(()=>importEvidenceBundle(unrelated),/restricted to/);
    const valid=join(dir,'evidence.qwen-dap.json');
    const output=exportEvidenceBundle({path:valid,evidence:{marker:'verified'}});
    assert.equal(output.format,'json');
    assert.deepEqual(importEvidenceBundle(valid).evidence,{marker:'verified'});
    const sarif=join(dir,'report.qwen-dap.sarif');
    exportEvidenceBundle({path:sarif,format:'sarif',evidence:{hypotheses:[]}});
    assert.equal(importEvidenceBundle(sarif).evidence.version,'2.1.0');
    const invalid=join(dir,'invalid.qwen-dap.sarif.json');
    writeFileSync(invalid,JSON.stringify({version:'2.1.0'}));
    assert.throws(()=>importEvidenceBundle(invalid),/requires a SARIF/);
    const scalar=join(dir,'scalar.qwen-dap.json');
    writeFileSync(scalar,'"secret"');
    assert.throws(()=>importEvidenceBundle(scalar),/structured JSON object/);
    const oversized=join(dir,'oversized.qwen-dap.json');
    writeFileSync(oversized,Buffer.alloc(8*1024*1024+1,0x20));
    assert.throws(()=>importEvidenceBundle(oversized),/8 MiB/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('F-48: .qwen-dap.sarif.json survives an export/import round trip', () => {
  const dir=mkdtempSync(join(tmpdir(),'qwen-evidence-'));
  try {
    const target=join(dir,'report.qwen-dap.sarif.json');
    const output=exportEvidenceBundle({path:target,format:'sarif',evidence:{hypotheses:[{id:'h1',title:'H'}]}});
    assert.equal(output.format,'sarif');
    const imported=importEvidenceBundle(target);
    assert.equal(imported.evidence.version,'2.1.0');
    assert.ok(Array.isArray(imported.evidence.runs));
    assert.equal(imported.evidence.runs[0].results[0].ruleId,'h1');
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('F-26: symlinked import sources and export targets are rejected, junction paths stay usable', () => {
  const dir=mkdtempSync(join(tmpdir(),'qwen-evidence-'));
  try {
    const source=join(dir,'real.qwen-dap.json');
    exportEvidenceBundle({path:source,evidence:{marker:'ok'}});
    const link=join(dir,'link.qwen-dap.json');
    symlinkSync(source,link);
    assert.equal(lstatSync(link).isSymbolicLink(),true);
    assert.throws(()=>importEvidenceBundle(link),/symlink/);
    const linkTarget=join(dir,'out.qwen-dap.json');
    symlinkSync(source,linkTarget);
    assert.throws(()=>exportEvidenceBundle({path:linkTarget,evidence:{marker:'x'},overwrite:true}),/symbolic link/);
    const subDir=join(dir,'sub');
    mkdirSync(subDir);
    const junction=join(dir,'junction');
    symlinkSync(subDir,junction,'junction');
    assert.equal(lstatSync(junction).isSymbolicLink(),true);
    const viaJunction=join(junction,'bundle.qwen-dap.json');
    exportEvidenceBundle({path:viaJunction,evidence:{marker:'junction'}});
    assert.equal(importEvidenceBundle(viaJunction).evidence.marker,'junction');
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('F-48: nesting depth and hypothesis count are bounded with typed errors', () => {
  const dir=mkdtempSync(join(tmpdir(),'qwen-evidence-'));
  try {
    let deep='';
    for(let i=0;i<200;i++) deep+='{'+'"a":';
    deep+='1';
    deep+='}'.repeat(200);
    const deepFile=join(dir,'deep.qwen-dap.json');
    writeFileSync(deepFile,deep);
    assert.throws(()=>importEvidenceBundle(deepFile),/nesting/);
    const shallow=join(dir,'shallow.qwen-dap.json');
    writeFileSync(shallow,JSON.stringify({a:{b:{c:1}}}));
    assert.equal(importEvidenceBundle(shallow).evidence.a.b.c,1);
    assert.throws(()=>exportEvidenceBundle({path:join(dir,'x.qwen-dap.json'),evidence:JSON.parse(deep)}),/nesting/);
    const many=join(dir,'many.qwen-dap.json');
    writeFileSync(many,JSON.stringify({hypotheses:Array.from({length:101},(_,i)=>({id:'h'+i}))}));
    assert.throws(()=>importEvidenceBundle(many),/at most 100 hypotheses/);
    const enough=join(dir,'enough.qwen-dap.json');
    writeFileSync(enough,JSON.stringify({hypotheses:Array.from({length:100},(_,i)=>({id:'h'+i}))}));
    assert.equal(importEvidenceBundle(enough).evidence.hypotheses.length,100);
    const cyclic={marker:'c'};cyclic.self=cyclic;
    assert.throws(()=>exportEvidenceBundle({path:join(dir,'c.qwen-dap.json'),evidence:cyclic}),/circular/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('F-48: exports leave no temporary or partial files behind, failed exports keep the target intact', () => {
  const dir=mkdtempSync(join(tmpdir(),'qwen-evidence-'));
  try {
    const target=join(dir,'clean.qwen-dap.json');
    exportEvidenceBundle({path:target,evidence:{marker:'first'}});
    assert.deepEqual(readdirSync(dir),['clean.qwen-dap.json']);
    assert.throws(()=>exportEvidenceBundle({path:target,evidence:{marker:'second'}}),/already exists/);
    assert.deepEqual(readdirSync(dir),['clean.qwen-dap.json']);
    assert.equal(importEvidenceBundle(target).evidence.marker,'first');
    assert.throws(()=>exportEvidenceBundle({path:join(dir,'missing','x.qwen-dap.json'),evidence:{}}),/directory/);
    assert.deepEqual(readdirSync(dir),['clean.qwen-dap.json']);
    assert.throws(()=>importEvidenceBundle(join(dir,'gone.qwen-dap.json')),/does not exist/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('F-20: SARIF informationUri points at the maintained fork repository', () => {
  const sarif = buildSarif({ hypotheses: [] });
  assert.equal(sarif.runs[0].tool.driver.informationUri, 'https://github.com/spk-c/Qwen-dap-mcp');
});

test('F-25: BigInt evidence is controlled-serialized instead of throwing a TypeError', () => {
  const dir=mkdtempSync(join(tmpdir(),'qwen-evidence-'));
  try {
    const target=join(dir,'big.qwen-dap.json');
    const output=exportEvidenceBundle({path:target,evidence:{count:9007199254740993n,nested:{flag:2n}}});
    assert.equal(output.format,'json');
    const imported=importEvidenceBundle(target);
    assert.equal(imported.evidence.count,'9007199254740993');
    assert.equal(imported.evidence.nested.flag,'2');
    const markdown=renderEvidenceMarkdown({hypotheses:[],extra:{big:5n}});
    assert.match(markdown,/"big": "5"/);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('F-25: direct markdown rendering marks circular references instead of throwing', () => {
  const cyclic={marker:'c'};cyclic.self=cyclic;
  const markdown=renderEvidenceMarkdown(cyclic);
  assert.match(markdown,/\[Circular\]/);
});

test('F-27: generated SARIF JSON exports are gitignored', () => {
  const gitignore=readFileSync(new URL('../.gitignore',import.meta.url),'utf8');
  assert.ok(gitignore.split(/\r?\n/).includes('*.qwen-dap.sarif.json'));
});

test('F-28: current documentation states the build-enforced 52 runtime modules', () => {
  const expectations=[
    ['README.md','source of truth for 52 runtime modules'],
    ['docs/README.md','authoritative runtime sources** (52 modules)'],
    ['docs/typescript-migration.md','all **52 runtime modules compiler coverage**'],
    ['CONTRIBUTING.md','(52 runtime modules)'],
  ];
  for(const [file,phrase] of expectations){
    const content=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    assert.ok(content.includes(phrase),file+' must state: '+phrase);
    assert.ok(!content.includes('51 runtime modules'),file+' must not claim 51 runtime modules');
  }
});
