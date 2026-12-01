import test from 'node:test';
import assert from 'node:assert/strict';
import { Graph, Heap } from '../../feature-challenger-v6/src/graph.ts';
import { createGraph, instance, call, decode } from '../runtime.mjs';

test('weighted penalties, legal first hops and bounded A* preserve exact results', async () => {
  const raw={0:{1:1,2:2},1:{0:1,2:1,3:3},2:{0:2,1:1,3:1},3:{1:3,2:1}};
  const b=await createGraph(raw,[1],4,[[1,3]]);
  const reference=new Graph(raw,[1],4,[[1,3]]);reference.prepare();
  assert.deepEqual(decode(b.centrality),[...reference.centrality]);assert.deepEqual(decode(b.traffic),[...reference.traffic]);
  for(let source=0;source<4;source++)for(let goal=0;goal<4;goal++)for(let limit=0;limit<=4;limit++){
    const legal=reference.adj[source].map(e=>e.to).slice(0,1);
    const penalty=(u,e)=>(u+e.to)%3*0.25;
    const matrix=Array.from({length:4},(_,u)=>({values:Array.from({length:4},(_,to)=>penalty(u,{to}))}));
    assert.deepEqual(decode(await call(b,'astar',{source,goal,limit,legal,penalty:matrix})),reference.astar(source,goal,{limit,legal:new Set(legal),penalty}));
  }
});

test('heap preserves priority, reverse-cost and node ties', async () => {
  const a = new Heap(), b = await instance('ZCL_HEAP');
  const items = [[3, 2, 2], [1, 2, 3], [0, 2, 3], [5, 1, 1], [7, 2, 0]];
  for (const [node, priority, cost] of items) { a.push(node, priority, cost); await call(b, 'push', {node, priority, cost}); }
  while (a.items.length) assert.deepEqual(decode(await call(b, 'pop')), a.pop());
});

test('graph metrics and all Dijkstra paths match for all 3-node graphs with weights 0(absent),1,2', async () => {
  for (let code = 0; code < 27; code++) {
    const raw = {0:{},1:{},2:{}}; let bits = code;
    for (const [u,v] of [[0,1],[0,2],[1,2]]) { const w = bits % 3; bits = Math.floor(bits/3); if(w){raw[u][v]=w;raw[v][u]=w;} }
    const a = new Graph(raw); a.prepare(); const b = await createGraph(raw);
    assert.deepEqual(decode(b.roads), a.roads.map(([u,v])=>({u,v})));
    assert.deepEqual(decode(b.centrality), [...a.centrality]);
    assert.deepEqual(decode(b.traffic), [...a.traffic]);
    assert.deepEqual(decode(b.landmarks), a.landmarks);
    assert.deepEqual(decode(b.distances).map(r=>r.values), a.distances.map(r=>[...r]));
    for(let source=0;source<3;source++) {
      const expected=a.dijkstra(source), actual=decode(await call(b,'dijkstra',{source}));
      assert.deepEqual(actual.distance,[...expected.distance]); assert.deepEqual(actual.first,[...expected.first]);
      assert.deepEqual(actual.parent,[...expected.parent]); assert.deepEqual(actual.order,expected.order);
      for(let goal=0;goal<3;goal++) for(let limit=0;limit<=3;limit++)
        assert.deepEqual(decode(await call(b,'astar',{source,goal,limit})),a.astar(source,goal,{limit}));
    }
  }
});
