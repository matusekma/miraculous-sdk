import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {firstCatchStep, collided, killShot} from '../src/tactics.ts';
import {Beliefs} from '../src/beliefs.ts';
import type {Position, Goblin, Observation} from '../src/types.ts';
const pos=(idx:number,node:number|null,transit:Position['transit']=null):Position=>({idx,node,transit});
const gob=(node:number|null,timer=0,dwell=0,transit:Position['transit']=null):Goblin=>({...pos(0,node,transit),destroy_timer:timer,dwell});
const graph=new Graph({0:{1:1,2:8},1:{0:1,2:1},2:{0:8,1:1}}); graph.prepare();

test('catch timing includes departing dwell-limited node, destruction, and busy road arrival',()=>{
  assert.equal(firstCatchStep(graph,gob(0,0,3),0),1);
  assert.equal(firstCatchStep(graph,gob(0,0,3),1),1);
  assert.equal(firstCatchStep(graph,gob(0,1),0),2);
  assert.equal(firstCatchStep(graph,gob(0,1),1),2);
  const t={frm:2,to:0,weight:8,progress:6};
  assert.equal(firstCatchStep(graph,gob(null,0,0,t),0),2);
  assert.equal(firstCatchStep(graph,gob(null,3,0,t),0),6);
  assert.equal(firstCatchStep(graph,gob(null,3,0,t),1),6);
});

test('collision reconstruction distinguishes same-direction, pre-crossing and actual road crossing',()=>{
  const tr=(frm:number,to:number,progress:number)=>pos(0,null,{frm,to,weight:8,progress});
  assert.equal(collided(tr(0,2,2),tr(0,2,3),tr(2,0,2),tr(2,0,3)),false);
  assert.equal(collided(tr(0,2,3),tr(0,2,4),tr(2,0,3),tr(2,0,4)),true);
  assert.equal(collided(tr(0,2,3),tr(0,2,4),tr(0,2,3),tr(0,2,4)),false);
  assert.equal(collided(pos(0,0),pos(0,1),pos(1,1),pos(1,0)),true);
  assert.equal(collided(pos(0,0),tr(0,2,1),pos(1,1),pos(1,0)),true);
});

test('priority catches exploit departure occupancy and opposite committed road',()=>{
  const unit={...pos(0,0),legal_targets:[1,2]};
  assert.equal(killShot(graph,unit,[pos(0,1)]),1);
  assert.equal(killShot(graph,unit,[pos(0,null,{frm:2,to:0,progress:2,weight:8})]),2);
});

function obs(tick:number,elf:Position,g:Goblin):Observation {
  return {tick,score:0,elves:[elf],goblins:[g],my:[],gifts:[],roadblocks:[]};
}
test('empty-carrier proof requires actual collision with an unchanged active goblin',()=>{
  const b=new Beliefs(graph,graph);
  b.observe(obs(0,pos(0,1),gob(0)));
  b.observe(obs(1,pos(0,2),gob(1)));
  assert.equal(b.empty.has(0),true); // Goblin occupies the Elf departure node.
  const busy=new Beliefs(graph,graph);
  busy.observe(obs(0,pos(0,1),gob(0,1)));
  busy.observe(obs(1,pos(0,2),gob(0,0)));
  assert.equal(busy.empty.has(0),false);
  const missed=new Beliefs(graph,graph);
  missed.observe(obs(0,pos(0,1),gob(0)));
  missed.observe(obs(2,pos(0,2),gob(1)));
  assert.equal(missed.empty.has(0),false);
});

test('posterior stays normalized, excludes own visited nodes, and uses no secret gift fields',()=>{
  const b=new Beliefs(graph,graph);
  const o=obs(0,pos(0,0),gob(2));
  Object.defineProperty(o,'gifts',{get(){throw new Error('secret access');}});
  Object.defineProperty(o,'carrying',{get(){throw new Error('secret access');}});
  b.observe(o);
  b.observe(obs(1,pos(0,1),gob(2,3)));
  const p=b.tracks.get(0)!.probability;
  assert.ok(Math.abs(p.reduce((a,v)=>a+v,0)-1)<1e-6);
  assert.equal(p[0],0); assert.equal(p[1],0);
});
