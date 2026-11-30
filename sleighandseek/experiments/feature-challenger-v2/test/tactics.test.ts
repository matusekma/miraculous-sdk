import { test } from "node:test";
import assert from "node:assert/strict";
import { Graph } from "../src/graph.ts";
import { bisectedCargo } from "../src/draft.ts";
import { lossBudget, observeEmpty } from "../src/movement.ts";
import { featureConfig } from "../src/generated/policies.ts";
import type { Memory } from "../src/movement.ts";
import type { Observation } from "../src/types.ts";

const memory = (): Memory => ({ history: new Map(), targets: new Map(), visits: new Map(), empty: new Set() });
const graph = new Graph({ "0": { "1": 4, "3": 2 }, "1": { "0": 4, "2": 1 },
  "2": { "1": 1, "3": 1 }, "3": { "0": 2, "2": 1 } });
graph.prepare();
const obs = (): Observation => ({ tick: 0, score: 0, roadblocks: [], gifts: [], carrying: { "0": [0] },
  elves: [{ idx: 0, node: 0, transit: null }],
  goblins: [{ idx: 0, node: null, transit: { frm: 1, to: 0, weight: 4, progress: 1 }, dwell: 0, destroy_timer: 0 }],
  my: [{ idx: 0, node: 0, transit: null, legal_targets: [1, 3] }] });

test("compiled loss budget changes behavior and avoids a committed opposite-road catch", () => {
  const config = { ...featureConfig.elf.movement, risk: 0.1, escape: 0, loss: 0 };
  const cheap = lossBudget(obs(), graph, graph, { "0": 1 }, memory(), config, 100);
  const safe = lossBudget(obs(), graph, graph, { "0": 1 }, memory(), { ...config, loss: 100 }, 100);
  assert.deepEqual(cheap, [1]); assert.deepEqual(safe, [3]);
});

test("empty inference requires consecutive observations and a nonbusy contact with no catch", () => {
  const mem = memory(), first = obs();
  first.goblins[0].node = 0; first.goblins[0].transit = null;
  observeEmpty(mem, first);
  assert.equal(mem.empty.size, 0);
  const next = structuredClone(first); next.tick = 1;
  observeEmpty(mem, next); assert.ok(mem.empty.has(0));
  const busy = memory(), prior = structuredClone(first); prior.goblins[0].destroy_timer = 1;
  observeEmpty(busy, prior); observeEmpty(busy, next); assert.equal(busy.empty.size, 0);
  const caught = memory(), afterCatch = structuredClone(next); afterCatch.goblins[0].destroy_timer = 3;
  observeEmpty(caught, first); observeEmpty(caught, afterCatch); assert.equal(caught.empty.size, 0);
  const gap = memory(); observeEmpty(gap, first); next.tick = 3; observeEmpty(gap, next); assert.equal(gap.empty.size, 0);
});

test("empty inference does not confuse sequential visits on different ticks", () => {
  const mem = memory(), first = obs();
  first.goblins[0].node = 2; first.goblins[0].transit = null;
  observeEmpty(mem, first);
  const next = structuredClone(first); next.tick = 1; next.elves[0].node = 1;
  observeEmpty(mem, next); assert.equal(mem.empty.size, 0);
});

test("territory bisection assigns every gift and puts remote cargo first", () => {
  const raw: Record<string, Record<string, number>> = {};
  for (let node = 0; node < 12; node++) {
    raw[node] = {};
    if (node) raw[node][node - 1] = 1;
    if (node < 11) raw[node][node + 1] = 1;
  }
  const map = new Graph(raw); map.prepare();
  const dests = { "0": 0, "1": 1, "2": 4, "3": 8, "4": 9, "5": 11 };
  const loadout = bisectedCargo(map, dests, { gift_ids: [5, 4, 3, 2, 1, 0], n_elves: 2 }, featureConfig.elf.loadout);
  assert.deepEqual([...loadout[0]].sort(), [0, 1, 2]); assert.deepEqual([...loadout[1]].sort(), [3, 4, 5]);
  assert.equal(loadout[0][0], 2); assert.equal(loadout[1][0], 5);
});
