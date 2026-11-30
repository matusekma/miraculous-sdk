import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Graph } from '../src/graph.ts';

function rawGraph(n: number) {
  const raw: Record<string, Record<string, number>> = {};
  for (let u = 0; u < n; u++) raw[u] = {};
  const add = (u: number, v: number, w: number) => { raw[u][v] = w; raw[v][u] = w; };
  for (let u = 1; u < n; u++) add(u - 1, u, 1 + u % 16);
  for (let u = 0; u < n; u++) for (let v = u + 2; v < n; v++) if ((u * 37 + v * 19) % 11 === 0) add(u, v, 1 + (u + v) % 16);
  return raw;
}

test('Dial APSP agrees with independent Floyd after slow tiles and blocks', () => {
  for (const n of [2, 8, 35, 80]) {
    const raw = rawGraph(n);
    const g = new Graph(raw, [0], 16, n > 8 ? [[1, 2]] : []);
    g.prepare();
    const d = Array.from({ length: n }, (_, u) => Array.from({ length: n }, (_, v) => u === v ? 0 : g.weight(u, v)));
    for (let k = 0; k < n; k++) for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) d[u][v] = Math.min(d[u][v], d[u][k] + d[k][v]);
    for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) assert.equal(g.distance(u, v), d[u][v]);
  }
});

test('bridges update after each block and identify a cycle becoming a tree', () => {
  const g = new Graph({0:{1:1,3:1},1:{0:1,2:1},2:{1:1,3:1,4:1},3:{0:1,2:1},4:{2:1}});
  const tail = g.adj[4][0].id;
  assert.deepEqual([...g.bridges()].map((v,i) => v ? i : -1).filter(v => v >= 0), [tail]);
  const blocked = new Set([g.adj[0][0].id]);
  assert.equal([...g.bridges(blocked)].reduce((a,b) => a+b,0), 4);
});

test('all-goal search uses nonnegative fixed costs and exposes only settled labels', () => {
  const g = new Graph({0:{1:1,2:4},1:{0:1,2:1},2:{0:4,1:1}});
  g.prepare();
  const search = g.search(0, (u,e) => u === 0 && e.to === 1 ? 9 : 0, new Set([1,2]), 3);
  assert.equal(search.distance[2], 4);
  assert.equal(search.first[2], 2);
  const partial = g.search(0, () => 0, new Set([1,2]), 1);
  assert.equal(partial.distance[1], Infinity);
});

test('lazy fallback distances do not need full APSP and disconnected nodes are infinite', () => {
  const g = new Graph({0:{1:2},1:{0:2},2:{}});
  assert.equal(g.distance(0,1),2);
  assert.equal(g.distance(0,2),Infinity);
});
