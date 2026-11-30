import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {Topology,pocketEntryRisk} from '../src/topology.ts';

test('articulation pockets include attached cycles, not just bridge/dead-end branches',()=>{
  const graph=new Graph({0:{1:1,2:1},1:{0:1,2:1,3:1},2:{0:1,1:1},3:{1:1,4:1,5:1},4:{3:1,5:1},5:{3:1,4:1}});
  const t=new Topology(graph);
  assert.ok(t.pockets.some(p=>p.gate===3&&p.nodes.includes(4)&&p.nodes.includes(5)));
  assert.equal(t.pockets[t.owner[4]].gate,1);
  for(const p of t.pockets) {
    const inside=new Set(p.nodes);assert.ok(!inside.has(p.gate));
    for(const u of inside) for(const e of graph.adj[u]) assert.ok(inside.has(e.to)||e.to===p.gate);
  }
});

test('pocket entry risk allows collecting all remaining cargo and never taxes exits',()=>{
  const graph=new Graph({0:{1:1,2:1},1:{0:1,2:1,3:1},2:{0:1,1:1},3:{1:1,4:1},4:{3:1,5:1},5:{4:1}});graph.prepare();
  const t=new Topology(graph),danger=new Float64Array(6).fill(1);
  assert.ok(pocketEntryRisk(t,graph,1,3,[0,5],danger)>0);
  assert.equal(pocketEntryRisk(t,graph,1,3,[5],danger),0);
  assert.equal(pocketEntryRisk(t,graph,3,1,[0,5],danger),0);
  danger.fill(100);assert.equal(pocketEntryRisk(t,graph,1,3,[0,5],danger),0);
});

test('a biconnected cycle has no small one-exit pocket; removing a road changes topology',()=>{
  const raw={0:{1:1,3:1},1:{0:1,2:1},2:{1:1,3:1},3:{0:1,2:1}};
  assert.equal(new Topology(new Graph(raw)).pockets.length,0);
  assert.ok(new Topology(new Graph(raw,[],1,[[0,3]])).pockets.length>0);
});
