import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Strategy} from '../src/strategy.ts';
import {detourBlocks,coverage,insertionRoutes} from '../src/draft.ts';
import {Graph} from '../src/graph.ts';
import type {Static,Observation} from '../src/types.ts';
export function fixture(side:'elf'|'goblin'='elf'):Static {
  const graph:Static['graph']={}; for(let u=0;u<25;u++) graph[u]={};
  for(let u=0;u<25;u++) for(const v of [u+1,u+5]) if(v<25 && (v!==u+1||u%5!==4)) graph[u][v]=graph[v][u]=1;
  return {side,graph,n_nodes:25,my_units:side==='elf'?[0,1]:[0,1,2],t_max:100,n_roadblocks:4,n_slow_tiles:2,slow_ticks:8,goblin_max_dwell:3,destroy_ticks:3,gift_dests:{0:4,1:9,2:14,3:19,4:24,5:20}};
}

test('draft gives every gift exactly once, legal starts and connected roadblocks',()=>{
  const stat=fixture(), s=new Strategy(stat), loadout=s.loadout({gift_ids:[0,1,2,3,4,5],n_elves:2});
  assert.deepEqual(Object.values(loadout).flat().sort((a,b)=>a-b),[0,1,2,3,4,5]);
  const starts=s.elfStarts({n_elves:2,carrying:loadout,goblin_starts:[0,12,23],roadblocks:[[0,1]],default_starts:[1,2],slow_tiles:[]});
  assert.equal(starts.length,2);for(const node of starts) assert.ok(!Object.values(stat.gift_dests!).includes(node));
  const g=new Graph(stat.graph);g.prepare();const blocks=detourBlocks(g,4,60);
  assert.equal(blocks.length,4); const closed=new Graph(stat.graph,[],1,blocks);
  for(let v=0;v<25;v++) assert.ok(Number.isFinite(closed.distance(0,v)));
  assert.equal(new Set(blocks.map(([u,v])=>Graph.key(u,v))).size,blocks.length);
  assert.equal(coverage(g,3).length,3);
});

test('a tree never gets disconnected for roadblock budget; empty loadouts are valid',()=>{
  const g=new Graph({0:{1:1},1:{0:1,2:1},2:{1:1}});g.prepare();
  assert.deepEqual(detourBlocks(g,2,20),[]);
  assert.deepEqual(insertionRoutes(g,[],{},2,1),{0:[],1:[]});
});

test('both sides produce legal action-order moves and synchronize unexpected terrain',()=>{
  for(const side of ['elf','goblin'] as const) {
    const stat=fixture(side),s=new Strategy(stat);
    if(side==='goblin') s.goblinSetup({n_goblins:3,n_elves:2,n_roadblocks:4,default_starts:[0,12,23],slow_tiles:[]});
    const elves=[{idx:0,node:1,transit:null},{idx:1,node:21,transit:null}], goblins=[0,12,23].map((node,idx)=>({idx,node,transit:null,destroy_timer:0,dwell:3}));
    const units=side==='elf'?elves:goblins;
    const obs:Observation={tick:0,score:0,elves,goblins,roadblocks:[[0,1]],slow_tiles:[11],carrying:{0:[0,1,2],1:[3,4,5]},gifts:[],my:units.map(u=>({...u,legal_targets:Object.keys(stat.graph[u.node]).map(Number).filter(v=>!(u.node===1&&v===0&&side==='elf'))}))};
    if(side==='goblin') {Object.defineProperty(obs,'carrying',{get(){throw Error('private carrying');}});Object.defineProperty(obs,'gifts',{get(){throw Error('private gifts');}});}
    const moves=s.moves(obs);assert.equal(moves.length,units.length);
    for(let i=0;i<moves.length;i++) assert.ok(moves[i]===null||obs.my[i].legal_targets.includes(moves[i]!));
    if(side==='goblin') assert.ok(moves.every(v=>v!==null));
    assert.equal(s.hunter.weight(6,11),8);assert.equal(s.evader.weight(0,1),Infinity);
  }
});
