import test from "node:test";
import assert from "node:assert/strict";
import { Graph } from "../src/graph.ts";
import { assign } from "../src/assignment.ts";
import { detourBlocks, insertionRoutes } from "../src/draft.ts";

export function fixture(size = 12): Record<string, Record<string, number>> {
  const raw: Record<string, Record<string, number>> = Object.fromEntries(Array.from({ length: size }, (_, i) => [i, {}]));
  const edge = (u: number, v: number, w: number) => { raw[u][v] = w; raw[v][u] = w; };
  for (let i = 0; i < size; i++) { edge(i, (i + 1) % size, 1 + (i * 7) % 5); edge(i, (i + 3) % size, 1 + (i * 3) % 7); }
  return raw;
}

test("ALT is admissible and consistent on all weighted fixture edges", () => {
  const graph = new Graph(fixture()); graph.prepare();
  for (let target = 0; target < graph.n; target++) for (let node = 0; node < graph.n; node++) {
    assert.ok(graph.lowerBound(node, target) <= graph.distance(node, target));
    for (const edge of graph.adj[node]) assert.ok(graph.lowerBound(node, target) <= edge.weight + graph.lowerBound(edge.to, target));
  }
});
test("A* equals Dijkstra for every pair including snow and removed roads", () => {
  const graph = new Graph(fixture(), [2, 5], 12, [[0, 1]]); graph.prepare();
  for (let u = 0; u < graph.n; u++) for (let v = 0; v < graph.n; v++) {
    const route = graph.astar(u, v);
    assert.equal(route.complete, true); assert.equal(route.cost, graph.distance(u, v));
    if (u !== v) assert.ok(graph.adj[u].some(e => e.to === route.first));
  }
  assert.equal(graph.weight(0, 1), Infinity); assert.equal(graph.weight(2, 3), 12);
});
test("A* nonnegative snapshot penalties preserve optimality against independent Floyd oracle", () => {
  const graph = new Graph(fixture(10)); graph.prepare();
  const penalty = (u: number, v: number) => (u * 7 + v * 3) % 6;
  const matrix = Array.from({ length: graph.n }, (_, u) => Array.from({ length: graph.n }, (_, v) => u === v ? 0 : graph.weight(u, v) + penalty(u, v)));
  for (let k = 0; k < graph.n; k++) for (let u = 0; u < graph.n; u++) for (let v = 0; v < graph.n; v++)
    matrix[u][v] = Math.min(matrix[u][v], matrix[u][k] + matrix[k][v]);
  for (let u = 0; u < graph.n; u++) for (let v = 0; v < graph.n; v++) {
    const route = graph.astar(u, v, { penalty: (node, edge) => penalty(node, edge.to) });
    assert.equal(route.cost, matrix[u][v]);
  }
});
test("ALT prunes dead-end branches without changing weighted shortest path", () => {
  const raw: Record<string, Record<string, number>> = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, {}]));
  for (let i = 1; i <= 50; i++) { raw[i - 1][i] = 2; raw[i][i - 1] = 2; raw[i - 1][i + 50] = 1; raw[i + 50][i - 1] = 1; }
  const graph = new Graph(raw); graph.prepare();
  const route = graph.astar(0, 50), dijkstra = graph.dijkstra(0, new Set(), 50);
  assert.equal(route.cost, 100);
  assert.ok(route.expansions < dijkstra.order.length);
});
test("bounded A* marks truncation and rejects invalid penalties", () => {
  const graph = new Graph(fixture()); graph.prepare();
  const result = graph.astar(0, 6, { limit: 1 });
  assert.equal(result.complete, false); assert.equal(result.expansions, 1);
  assert.throws(() => graph.astar(0, 6, { penalty: () => -1 }));
  assert.throws(() => graph.astar(0, 6, { penalty: () => Infinity }));
});
test("A* respects first-hop legality and unreachable targets", () => {
  const graph = new Graph(fixture()); graph.prepare();
  assert.equal(graph.astar(0, 7, { legal: new Set([1]) }).first, 1);
  assert.equal(graph.astar(0, 7, { legal: new Set() }).complete, false);
  const disconnected = new Graph({ 0: {}, 1: {} }); disconnected.prepare();
  assert.equal(disconnected.lowerBound(0, 1), 0);
  assert.equal(disconnected.astar(0, 1).complete, false);
});
function brute(costs: number[][], row = 0, used = new Set<number>()): number {
  if (row === costs.length) return 0;
  let best = Infinity;
  for (let column = 0; column < costs[0].length; column++) {
    if (used.has(column)) continue;
    used.add(column); best = Math.min(best, costs[row][column] + brute(costs, row + 1, used)); used.delete(column);
  }
  return best;
}
test("deterministic rectangular assignment reaches global minimum", () => {
  for (let seed = 0; seed < 20; seed++) {
    const costs = Array.from({ length: 4 }, (_, u) => Array.from({ length: 6 }, (_, v) => ((u + 1) * (v + seed + 5) * 17) % 31 - 4));
    const result = assign(costs);
    assert.equal(new Set(result).size, 4);
    assert.equal(result.reduce((sum, column, row) => sum + costs[row][column], 0), brute(costs));
    assert.deepEqual(result, assign(costs));
  }
  assert.deepEqual(assign([[0, 0], [0, 0]]), [0, 1]);
  assert.throws(() => assign([[1], [2]])); assert.throws(() => assign([[NaN]]));
});
test("detour roadblocks keep connected map and never exceed quota", () => {
  const raw = fixture(20), graph = new Graph(raw); graph.prepare();
  const blocks = detourBlocks(graph, 6, 30);
  assert.ok(blocks.length <= 6); assert.equal(new Set(blocks.map(([u, v]) => Graph.key(u, v))).size, blocks.length);
  const pruned = new Graph(raw, [], 1, blocks);
  assert.equal(pruned.dijkstra(0).order.length, graph.n);
});
test("insertion draft is deterministic and partitions gifts exactly", () => {
  const graph = new Graph(fixture()); graph.prepare();
  const gifts = [0, 1, 2, 3, 4, 5, 6, 7], destinations = Object.fromEntries(gifts.map(g => [g, g + 2]));
  const result = insertionRoutes(graph, gifts, destinations, 3, 0.5);
  assert.deepEqual(Object.values(result).flat().sort((a, b) => a - b), gifts);
  assert.deepEqual(result, insertionRoutes(graph, gifts, destinations, 3, 0.5));
  assert.deepEqual(insertionRoutes(graph, [], {}, 2, 0.5), { 0: [], 1: [] });
});
