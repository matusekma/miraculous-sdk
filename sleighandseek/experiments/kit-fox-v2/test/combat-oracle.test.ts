import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Graph} from '../src/graph.ts';
import {combatStep} from '../src/combat.ts';

test('1200 local combat transitions match the official engine: 1–3 Elves, 1–4 Goblins, busy/roads/blocks/order',()=>{
  const r=spawnSync('python3',[new URL('../tools/combat-oracle.py',import.meta.url).pathname],{encoding:'utf8',maxBuffer:16*1024*1024,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  assert.equal(r.status,0,r.stderr);
  const fixture=JSON.parse(r.stdout),hunter=new Graph(fixture.graph);
  const evaders=[hunter,new Graph(fixture.graph,[],1,[[0,2]])];
  assert.equal(fixture.cases.length,1200);
  for(const [i,c] of fixture.cases.entries()) {
    const actual=combatStep(hunter,evaders[c.blocks.length],c.before,c.elfMoves,c.goblinMoves,c.destinations,3,3,c.order);
    actual.lost.sort((a,b)=>a-b);actual.delivered.sort((a,b)=>a-b);
    assert.deepEqual(actual,c.expected,`engine case ${i}: ${JSON.stringify(c)}`);
  }
});
