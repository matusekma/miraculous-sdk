import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {collided} from '../src/tactics.ts';
import type {Position} from '../src/types.ts';

test('collision geometry agrees with 1458 actual official-engine one-step outcomes',()=>{
  const result=spawnSync('python3',[new URL('../tools/collision-oracle.py',import.meta.url).pathname],{encoding:'utf8',maxBuffer:8*1024*1024,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  assert.equal(result.status,0,result.stderr);
  const fixtures=JSON.parse(result.stdout) as [Position,Position,Position,Position,boolean][];
  assert.ok(fixtures.length>1000);
  for(const [a0,b0,a1,b1,expected] of fixtures) assert.equal(collided(a0,a1,b0,b1),expected,JSON.stringify({a0,b0,a1,b1}));
});
