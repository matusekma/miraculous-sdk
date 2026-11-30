import test from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {trafficWithClosures, adaptiveBlocks} from '../src/roadblocks.ts';
const graph=()=>new Graph({'0':{'1':1,'3':1},'1':{'0':1,'2':1},'2':{'1':1,'3':1},'3':{'0':1,'2':1}});
test('traffic is recomputed over the open Elf graph, without mutating hunter distances',()=>{
  const g=graph();g.prepare();const blocked=new Set([0]);
  const traffic=trafficWithClosures(g,blocked);
  assert.equal(traffic[0],0);
  assert.ok(traffic.some(x=>x>0));
  assert.equal(g.distance(0,1),1);
  assert.deepEqual(traffic,trafficWithClosures(g,blocked));
});
test('adaptive blocks never disconnect, duplicate, or exceed budget',()=>{
  const g=graph();g.prepare();const blocks=adaptiveBlocks(g,8,70);
  assert.equal(blocks.length,1);
  const e=new Graph({'0':{'1':1,'3':1},'1':{'0':1,'2':1},'2':{'1':1,'3':1},'3':{'0':1,'2':1}},[],1,blocks);
  assert.equal(e.dijkstra(0).order.length,4);
});
test("adaptive closure invariants across 40 varied weighted graphs",()=>{
  let state=173;
  const rand=(m:number)=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%m;};
  for(let trial=0;trial<40;trial++){
    const n=8+rand(24),raw:Record<string,Record<string,number>>={};
    for(let u=0;u<n;u++)raw[u]={};
    const add=(u:number,v:number,w:number)=>{raw[u][v]=raw[v][u]=w;};
    for(let u=1;u<n;u++)add(u,rand(u),1+rand(16));
    for(let i=0;i<n*2;i++){const u=rand(n),v=rand(n);if(u!==v)add(u,v,1+rand(16));}
    const g=new Graph(raw);g.prepare();
    const budget=rand(7),blocks=adaptiveBlocks(g,budget,30);
    assert.ok(blocks.length<=budget);
    assert.equal(new Set(blocks.map(([u,v])=>Graph.key(u,v))).size,blocks.length);
    assert.equal(new Graph(raw,[],1,blocks).dijkstra(0).order.length,n);
    assert.deepEqual(adaptiveBlocks(g,budget,30),blocks);
  }
});
