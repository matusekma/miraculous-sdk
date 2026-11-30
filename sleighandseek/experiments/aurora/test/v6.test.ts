import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Graph } from "../src/graph.ts";
import { countBits, goblinETA, timedRoutes } from "../src/timed-routing.ts";
import { GoblinController, headingWeight } from "../src/goblin.ts";
import { featureConfig } from "../src/generated/feature-config.ts";

const raw = { 0: { 1: 1, 3: 2 }, 1: { 0: 1, 2: 1 }, 2: { 1: 1, 3: 2 }, 3: { 0: 2, 2: 2 } };
function graph(): Graph { const g = new Graph(raw); g.prepare(); return g; }
const goblin = { idx: 0, node: 2, transit: null, destroy_timer: 0, dwell: 0 };

test("threat masks count every hunter once including bit 31", () => {
  assert.equal(countBits(-1), 32);
  assert.equal(countBits(1 << 31), 1);
  assert.equal(countBits((1 << 31) | 3), 3);
});
test("weighted ETA includes current transit destruction and simultaneous departure", () => {
  const g = graph();
  assert.equal(goblinETA(g, goblin, 2), 0);
  assert.equal(goblinETA(g, goblin, 1), 0);
  assert.equal(goblinETA(g, { ...goblin, destroy_timer: 3 }, 1), 3);
  assert.equal(goblinETA(g, { ...goblin, node: null, transit: { frm: 3, to: 2, weight: 5, progress: 1 } }, 1), 4);
});
test("unthreatened timed routes reproduce shortest travel and obey legal first hops", () => {
  const g = graph();
  for (let source = 0; source < g.n; source++) {
    const routes = timedRoutes(g, g, [], source, new Set(g.adj[source].map(e => e.to)), -1, 0, featureConfig.elf.routing, g.n);
    for (let goal = 0; goal < g.n; goal++) assert.equal(routes.cost[goal], g.distance(source, goal));
  }
  const routes = timedRoutes(g, g, [], 0, new Set([3]), -1, 0, featureConfig.elf.routing, g.n);
  assert.equal(routes.first[2], 3);
  assert.equal(routes.cost[2], 4);
  assert.equal(timedRoutes(g, g, [], 0, new Set(), -1, 0, featureConfig.elf.routing, g.n).cost[2], Infinity);
});
test("an opposite-road hunter is priced even beyond the speculative horizon", () => {
  const g = graph(), hunter = { ...goblin, node: null, transit: { frm: 3, to: 0, weight: 8, progress: 1 } };
  const routes = timedRoutes(g, g, [hunter], 0, new Set([3]), -1, 0, { ...featureConfig.elf.routing, horizon: 1 }, g.n);
  assert.equal(countBits(routes.mask[3]), 1);
  assert.equal(routes.cost[3], 2 + featureConfig.elf.routing.catch);
  const busy = timedRoutes(g, g, [{ ...hunter, destroy_timer: 3 }], 0, new Set([3]), -1, 0, featureConfig.elf.routing, g.n);
  assert.equal(countBits(busy.mask[3]), 0);
});
test("bounded timed search never presents an unsettled goal as complete", () => {
  const g = graph(), routes = timedRoutes(g, g, [], 0, new Set([1, 3]), -1, 0, featureConfig.elf.routing, 1);
  assert.equal(routes.expansions, 1);
  assert.equal(routes.cost[1], Infinity);
});
test("team-scaled heading weight interpolates from solo to full-team pressure", () => {
  assert.equal(headingWeight(3, 8, 0, 3), 3);
  assert.equal(headingWeight(3, 8, 1, 3), 3);
  assert.ok(Math.abs(headingWeight(3, 8, 2, 3) - (3 + 5 / 3)) < 1e-12);
  assert.equal(headingWeight(3, 8, 4, 3), 8);
  assert.equal(headingWeight(3, 8, 32, 3), 8);
});
test("territory pursuit takes guaranteed crossing and respects busy dwell and unit ordering", () => {
  const g = graph(), controller = new GoblinController(g, g, 200, 3, featureConfig.goblin);
  const elves = [{ idx: 0, node: null, transit: { frm: 1, to: 0, weight: 4, progress: 1 } }];
  const goblins = [{ ...goblin, idx: 0, node: 0, dwell: 3 }, { ...goblin, idx: 1, destroy_timer: 2 }];
  const obs = { tick: 20, score: 0, elves, goblins, my: [
    { ...goblins[1], legal_targets: [1, 3] }, { ...goblins[0], legal_targets: [1, 3] }
  ] };
  assert.deepEqual(controller.moves(obs), [null, 1]);
});
test("runtime has no opponent seed filesystem clock or random strategy selectors", () => {
  for (const file of ["bot.ts", "src/elf.ts", "src/goblin.ts", "src/timed-routing.ts", "src/strategy.ts"]) {
    const text = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.doesNotMatch(text, /process\.(argv|env)|Math\.random|\bDate\.|\bperformance\.|opus|astra|sol56|sol61|seed|signature|node:fs/i);
  }
});
