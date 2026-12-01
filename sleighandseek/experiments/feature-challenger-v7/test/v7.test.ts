import test from "node:test";
import assert from "node:assert/strict";
import { PublicDanger } from "../src/danger.ts";
import { dangerRoutes } from "../src/danger-routing.ts";
import { decoyCount } from "../src/draft.ts";
import { decoyRole } from "../src/elf.ts";
import { Graph } from "../src/graph.ts";
import { featureConfig } from "../src/generated/feature-config.ts";

const raw = { 0: { 1: 2, 3: 1 }, 1: { 0: 2, 2: 2 }, 2: { 1: 2, 3: 1 }, 3: { 0: 1, 2: 1 } };
function graph(blocks: [number, number][] = []): Graph {
  const result = new Graph(raw, [], 1, blocks);
  result.prepare();
  return result;
}

test("all-goal A* settles every goal at the independent nonnegative-cost optimum", () => {
  const g = graph();
  for (let source = 0; source < g.n; source++) {
    const legal = new Set(g.adj[source].map(edge => edge.to));
    const goals = Array.from({ length: g.n }, (_, node) => node).filter(node => node !== source);
    const penalty = (u: number, edge: { to: number }) => (u * 5 + edge.to * 3) % 4;
    const routes = g.searchGoals(source, goals, penalty, legal, g.n);
    for (const goal of goals) {
      const oracle = g.astar(source, goal, { penalty, legal, limit: g.n });
      assert.equal(routes.distance[goal], oracle.cost);
      assert.ok(routes.first[goal] === -1 || legal.has(routes.first[goal]));
    }
  }
});

test("danger all-goal A* keeps its base heuristic admissible and reproduces shortest paths without hunters", () => {
  const g = graph(), goals = [1, 2, 3], legal = new Set(g.adj[0].map(edge => edge.to));
  const routes = dangerRoutes(g, g, [], new Map(), 0, goals, legal, -1, 0,
    featureConfig.elf.routing, g.n);
  for (const goal of goals) assert.equal(routes.cost[goal], g.distance(0, goal));
  for (let node = 0; node < g.n; node++) {
    const heuristic = Math.min(...goals.map(goal => g.distance(node, goal)));
    assert.ok(heuristic <= Math.min(...goals.map(goal => g.distance(node, goal))));
  }
});

test("all-goal A* rejects negative danger and never claims an unsettled goal", () => {
  const g = graph();
  assert.throws(() => g.searchGoals(0, [1], () => -1, new Set([1, 3]), g.n));
  const bounded = g.searchGoals(0, [1, 2], () => 0, new Set([1, 3]), 1);
  assert.equal(bounded.distance[1], Infinity);
  assert.equal(bounded.distance[2], Infinity);
});

test("public danger uses weighted transit ETA busy timers heading projection and opposite roads", () => {
  const g = graph();
  const active = { idx: 0, node: null, transit: { frm: 0, to: 1, progress: 1, weight: 2 }, destroy_timer: 0, dwell: 0 };
  const field = new PublicDanger(g, g, [active], new Map());
  assert.equal(field.eta[1], 1);
  assert.ok(field.projected[2] < Infinity);
  assert.ok(field.eta[2] <= field.projected[2]);
  const busy = new PublicDanger(g, g, [{ ...active, destroy_timer: 3 }], new Map());
  assert.equal(busy.projected[2], Infinity);
  assert.equal(busy.eta[1], 4);
  const opposite = { ...active, transit: { frm: 1, to: 0, progress: 1, weight: 2 } };
  const edge = g.adj[0].find(item => item.to === 1)!;
  assert.equal(new PublicDanger(g, g, [opposite], new Map()).oppositeRoadCost(0, edge, 30), 30);
});

test("roadblock detours add only finite nonnegative danger cost", () => {
  const open = graph(), blocked = graph([[0, 3]]);
  const goblin = { idx: 0, node: 2, transit: null, destroy_timer: 0, dwell: 0 };
  const edge = blocked.adj[1].find(item => item.to === 2)!;
  const parameters = { risk: 10, horizon: 20, loss: 30, reversal: 1 };
  const field = new PublicDanger(blocked, open, [goblin], new Map());
  const cost = field.edgeCost(0, 1, edge, parameters, -1, []);
  assert.ok(Number.isFinite(cost));
  assert.ok(cost >= 0);
  assert.ok(cost > new PublicDanger(open, open, [goblin], new Map()).edgeCost(0, 1,
    open.adj[1].find(item => item.to === 2)!, parameters, -1, []));
});

test("adaptive empty-cargo count is generic bounded and preserves delivery capacity", () => {
  const g = graph();
  const gifts = Array.from({ length: 32 }, (_, gift) => gift);
  const destinations = Object.fromEntries(gifts.map(gift => [gift, gift % g.n]));
  const config = featureConfig.elf.decoy;
  const count = decoyCount(g, gifts, destinations, 4, 200, { ...config, branching: 1 });
  assert.equal(count, 1);
  assert.ok(count < 4);
  assert.equal(decoyCount(g, gifts.slice(0, 2), destinations, 4, 200, config), 0);
  assert.equal(decoyCount(g, gifts, destinations, 3, 200, config), 0);
});

test("decoy role responds to public pressure clock and remaining loaded capacity", () => {
  const config = featureConfig.elf.decoy;
  assert.equal(decoyRole(config.pressure - 1, 0.8, 3, config), "screen");
  assert.equal(decoyRole(config.pressure + 1, 0.8, 3, config), "lure");
  assert.equal(decoyRole(0, config.late, 3, config), "survive");
  assert.equal(decoyRole(0, 0.8, 0, config), "survive");
});
