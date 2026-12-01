import assert from 'node:assert/strict';
import {readFileSync,realpathSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {root,files,digest} from './provenance.mjs';

export function auditProduction(){
  const config=JSON.parse(readFileSync(join(root,'abap_transpile.json')));
  assert.deepEqual(config.options.kernel,{allow:[]},'build must forbid every kernel escape');
  const sources=files(join(root,'src'));
  for(const path of sources)assert.doesNotMatch(readFileSync(path,'utf8'),/@KERNEL/i,`kernel escape in ${path}`);
  const queue=[join(root,'bot.mjs')],seen=new Set(),compiled={};
  while(queue.length){
    const path=realpathSync(queue.pop());if(seen.has(path))continue;seen.add(path);
    const rel=relative(root,path);assert.ok(!rel.startsWith('..'),'production imports outside the port');
    assert.doesNotMatch(rel,/^(test|tools)\//,'test-only oracle reachable from production');
    const source=readFileSync(path,'utf8');
    assert.doesNotMatch(source,/feature-challenger-v6\//,'original bot reachable from production');
    if(rel.startsWith('build/'))compiled[rel]=digest(source);
    for(const [,specifier] of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)){
      if(specifier.startsWith('.'))queue.push(resolve(dirname(path),specifier));
      else assert.ok(['node:readline','@abaplint/runtime'].includes(specifier),`unexpected production dependency: ${specifier}`);
    }
  }
  return {kernel_escapes:0,generated_modules:Object.keys(compiled).length,
    production_modules:[...seen].map(p=>relative(root,p)).concat(sources.map(p=>relative(root,p))).sort(),compiled_manifest:compiled};
}
