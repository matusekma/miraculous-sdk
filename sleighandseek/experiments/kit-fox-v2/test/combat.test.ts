import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {combatStep} from '../src/combat.ts';
import type {CombatState} from '../src/combat.ts';
const graph=new Graph({0:{1:1,2:8},1:{0:1,2:3},2:{0:8,1:3}});
const state=():CombatState=>({elves:[{idx:0,node:0,transit:null,carrying:[0,1]}],goblins:[{idx:0,node:1,transit:null,destroy_timer:0,dwell:0}],delivered:[],lost:[]});

test('catch precedes delivery and pins a node catcher at the shared departure node',()=>{
  const before=state();const after=combatStep(graph,graph,before,[1],[0],{0:2,1:1},3,3);
  assert.deepEqual(after.lost,[0]);assert.deepEqual(after.delivered,[1]);
  assert.equal(after.goblins[0].node,0); // Weight-one swap is an edge catch, not a pin at min shared.
  assert.equal(after.goblins[0].destroy_timer,3);
  assert.deepEqual(before.elves[0].carrying,[0,1]);
  const pinned=combatStep(graph,graph,state(),[2],[0],{0:2,1:1},3,3);
  assert.equal(pinned.goblins[0].node,0);assert.equal(pinned.goblins[0].transit,null);
  assert.equal(pinned.elves[0].transit?.to,2);
});

test('busy road catch travels inert, then waits full destruction ticks; forced dwell moves',()=>{
  const s=state();s.goblins[0]={idx:0,node:null,transit:{frm:2,to:0,progress:7,weight:8},destroy_timer:3,dwell:0};
  let a=combatStep(graph,graph,s,[null],[null],{0:2,1:1},3,3);
  assert.equal(a.goblins[0].node,0);assert.equal(a.goblins[0].destroy_timer,3);assert.deepEqual(a.lost,[]);
  for(let i=0;i<3;i++) a=combatStep(graph,graph,a,[null],[null],{0:2,1:1},3,3);
  assert.equal(a.goblins[0].destroy_timer,0);assert.deepEqual(a.lost,[]);
  a=combatStep(graph,graph,a,[null],[null],{0:2,1:1},3,3);assert.equal(a.lost.length,1);
  const forced=state();forced.goblins[0].node=2;forced.goblins[0].dwell=3;
  const f=combatStep(graph,graph,forced,[1],[null],{0:2,1:1},3,3);
  assert.equal(f.goblins[0].transit?.to,0);assert.equal(f.goblins[0].dwell,0);
});

test('multiple catches consume the arriving gift; catches process all nodes before edges',()=>{
  const s=state();s.goblins.push({...s.goblins[0],idx:1});
  const after=combatStep(graph,graph,s,[1],[null,null],{0:2,1:1},3,3);
  assert.deepEqual(after.lost,[0,1]);assert.deepEqual(after.delivered,[]);
});
