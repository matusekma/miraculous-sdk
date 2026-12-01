import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {featureConfig} from '../../feature-challenger-v6/src/generated/feature-config.ts';
import {auditProduction} from '../tools/audit.mjs';
test('runtime import closure is self-contained and kernel escapes are forbidden',()=>{
 const a=auditProduction();assert.ok(a.production_modules.includes('src/zcl_strategy.clas.abap'));assert.equal(a.kernel_escapes,0);assert.ok(a.generated_modules>0);
});
test('every ABAP configuration constant equals the frozen production feature value',()=>{
 const source=readFileSync(new URL('../src/zcl_config.clas.abap',import.meta.url),'utf8');
 const actual=Object.fromEntries([...source.matchAll(/CONSTANTS (\w+) TYPE (\w+) VALUE '([^']*)'\./g)].map(([,k,type,v])=>[k,type==='f'?Number(v):v]));
 const expected={};function walk(obj,keys=[]){for(const[k,v]of Object.entries(obj)){const next=[...keys,k];if(typeof v==='object')walk(v,next);else expected[next.map((p,i)=>i===0?p==='elf'?'e':'g':p).join('_')]=v;}}walk(featureConfig);
 assert.deepEqual(actual,expected);
});
