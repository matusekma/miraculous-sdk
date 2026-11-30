import test from "node:test";
import assert from "node:assert/strict";
import { ArrivalEnvelope } from "../src/arrival-envelope.ts";
import { Graph } from "../src/graph.ts";
import { GoblinController, crossedDuringTick } from "../src/goblin.ts";
import { ElfController } from "../src/elf.ts";
import { certainFirstCatches, timedRoutes } from "../src/timed-routing.ts";
import { Strategy } from "../src/strategy.ts";
import { featureConfig } from "../src/generated/feature-config.ts";
import { compileFeatures } from "../tools/compiler.ts";
import { readFileSync } from "node:fs";
import type { Position, Goblin, Static } from "../src/types.ts";
import type { StrategyConfig } from "../src/policy.ts";

function road(frm: number, to: number, progress: number, weight = 8): Position {
  return { idx: 0, node: null, transit: { frm, to, progress, weight } };
}
const at = (node: number): Position => ({ idx: 0, node, transit: null });
const hunter = (position: Position, timer = 0): Goblin => ({ ...position, destroy_timer: timer, dwell: 0 });

test("incremental arrival envelope equals the brute-force exclusion after ties and updates", () => {
  for (const count of [0, 1, 2, 8, 32]) {
    const rows = Array.from({ length: count }, (_, i) => Float64Array.from({ length: 31 }, (_, n) => (i * 3 + n) % 7));
    const envelope = new ArrivalEnvelope(rows, 31), output = new Float64Array(31);
    for (let step = 0; step < 100; step++) {
      for (let i = 0; i < count; i++) {
        envelope.excluding(i, output);
        for (let node = 0; node < 31; node++) assert.equal(output[node], Math.min(...rows.filter((_, k) => i !== k).map(row => row[node])));
      }
      if (count) envelope.update(step % count, Float64Array.from({ length: 31 }, (_, node) => (step * 17 + node * 3) % 13), step % 4);
      else assert.ok(envelope.minimum.every(value => value === Infinity));
    }
  }
});
test("public crossing evidence covers only the tick that meets or passes", () => {
  assert.ok(crossedDuringTick(road(0, 1, 3), road(0, 1, 4), road(1, 0, 3), road(1, 0, 4)));
  assert.ok(crossedDuringTick(road(0, 1, 4), road(0, 1, 5), road(1, 0, 3), road(1, 0, 4)));
  assert.ok(!crossedDuringTick(road(0, 1, 1), road(0, 1, 2), road(1, 0, 1), road(1, 0, 2)));
  assert.ok(!crossedDuringTick(road(0, 1, 6), road(0, 1, 7), road(1, 0, 5), road(1, 0, 6)));
  assert.ok(!crossedDuringTick(road(0, 1, 3), road(0, 1, 4), road(0, 1, 3), road(0, 1, 4)));
  assert.ok(!crossedDuringTick(road(0, 1, 3), road(0, 1, 4), road(1, 0, 3, 10), road(1, 0, 4, 10)));
  assert.ok(crossedDuringTick(at(0), road(0, 1, 1, 2), road(1, 0, 1, 2), at(0)));
});
test("compiled inference policy changes failed-crossing detection without private fields", () => {
  const graph = new Graph({ 0: { 1: 8 }, 1: { 0: 8 } }); graph.prepare();
  for (const policy of ["node-evidence", "node-and-crossing-evidence"] as const) for (const timer of [0, 3]) {
    const config = { ...featureConfig.goblin, inference: { policy } };
    const controller = new GoblinController(graph, graph, 100, 3, config);
    for (const tick of [3, 4]) controller.observe({ tick, score: 0, elves: [road(0, 1, tick)],
      goblins: [hunter(road(1, 0, tick), tick === 4 ? timer : 0)], my: [] });
    assert.equal(controller.empty.has(0), policy === "node-and-crossing-evidence" && timer === 0);
  }
});
test("a hunter two ticks behind cannot catch the departed source", () => {
  const graph = new Graph({ 0: { 1: 1, 3: 1 }, 1: { 0: 1, 2: 1 }, 2: { 1: 1 }, 3: { 0: 1 } }); graph.prepare();
  const routes = timedRoutes(graph, graph, [hunter(at(2))], 0, new Set([3]), -1, 0, featureConfig.elf.routing, graph.n);
  assert.equal(routes.mask[3], 0);
  assert.equal(routes.cost[3], 1);
});
test("guaranteed first-road loss distinguishes commitments from movable enemies", () => {
  assert.equal(certainFirstCatches(0, 1, [hunter(at(0))], 8), 1);
  assert.equal(certainFirstCatches(0, 1, [hunter(at(1))], 8), 0);
  assert.equal(certainFirstCatches(0, 1, [hunter(road(1, 0, 3))], 8), 1);
  assert.equal(certainFirstCatches(0, 1, [hunter(road(1, 0, 3), 1)], 8), 0);
  assert.equal(certainFirstCatches(0, 1, [hunter(road(2, 1, 3, 5))], 2), 1);
  assert.equal(certainFirstCatches(0, 1, [hunter(road(2, 1, 3, 5))], 1), 0);
  assert.equal(certainFirstCatches(0, 1, [hunter(road(0, 1, 3))], 8), 0);
});
test("finite-loss policy redirects away from cargo certainly lost before delivery", () => {
  const graph = new Graph({ 0: { 1: 1, 2: 2 }, 1: { 0: 1 }, 2: { 0: 2 } }); graph.prepare();
  const config = structuredClone(featureConfig.elf);
  const obs = { tick: 1, score: 0, roadblocks: [], gifts: [], elves: [at(0)], goblins: [hunter(at(0))],
    my: [{ ...at(0), legal_targets: [1, 2] }], carrying: { 0: [0, 1] } };
  const baseline = new ElfController(graph, graph, { 0: 1, 1: 2 }, 200, { ...config, routing: { ...config.routing, policy: "timed-budget", trap: 0 } });
  const breakthrough = new ElfController(graph, graph, { 0: 1, 1: 2 }, 200, { ...config, routing: { ...config.routing, policy: "finite-loss-breakthrough", trap: 0 } });
  assert.deepEqual(baseline.moves(obs), [1]);
  assert.deepEqual(breakthrough.moves(obs), [2]);
});
test("safe-region starts maximize reachable weighted goals and exclude every destination", () => {
  const raw = { 0: { 1: 1 }, 1: { 0: 1, 2: 1 }, 2: { 1: 1, 3: 1 }, 3: { 2: 1, 4: 1 }, 4: { 3: 1, 5: 1 }, 5: { 4: 1 } };
  const stat: Static = { side: "elf", graph: raw, n_nodes: 6, gift_dests: { 0: 5 }, my_units: [0], t_max: 200,
    destroy_ticks: 3, goblin_max_dwell: 3, n_roadblocks: 0 };
  const config: StrategyConfig = structuredClone(featureConfig);
  config.elf.elf_starts.policy = "safe-region";
  const strategy = new Strategy(stat, config);
  const starts = strategy.elfStarts({ n_elves: 1, carrying: { 0: [0] }, goblin_starts: [0], roadblocks: [], default_starts: [1] });
  assert.equal(starts[0], 2);
  config.elf.elf_starts.policy = "safe-burst";
  const burst = new Strategy(stat, config);
  assert.equal(burst.elfStarts({ n_elves: 1, carrying: { 0: [0] }, goblin_starts: [0], roadblocks: [], default_starts: [1] })[0], 4);
  const adaptiveRegion = new Strategy(stat, { ...config, elf: { ...config.elf,
    elf_starts: { ...config.elf.elf_starts, policy: "adaptive-start", team_min: 1, team_max: 1, territory_gain: 0, territory_cost: 100000 } } });
  assert.equal(adaptiveRegion.elfStarts({ n_elves: 1, carrying: { 0: [0] }, goblin_starts: [0], roadblocks: [], default_starts: [1] })[0], 2);
  const adaptiveBurst = new Strategy(stat, { ...config, elf: { ...config.elf,
    elf_starts: { ...config.elf.elf_starts, policy: "adaptive-start", team_min: 2, team_max: 4, territory_gain: 100000, territory_cost: 0 } } });
  assert.equal(adaptiveBurst.elfStarts({ n_elves: 1, carrying: { 0: [0] }, goblin_starts: [0], roadblocks: [], default_starts: [1] })[0], 4);
});
test("every new policy compiles with strict required parameters and drives the selected implementation", () => {
  const elf = readFileSync(new URL("../features/elf.feature", import.meta.url), "utf8");
  const goblin = readFileSync(new URL("../features/goblin.feature", import.meta.url), "utf8");
  for (const opening of ["safe-burst", "safe-region", "adaptive-start"]) for (const routing of ["timed-budget", "finite-loss-breakthrough"])
    for (const inference of ["node-evidence", "node-and-crossing-evidence"]) {
      const config = compileFeatures(elf.replace("select adaptive-start", "select " + opening)
        .replace("select finite-loss-breakthrough", "select " + routing), goblin.replace("select node-and-crossing-evidence", "select " + inference));
      assert.equal(config.elf.elf_starts.policy, opening);
      assert.equal(config.elf.routing.policy, routing);
      assert.equal(config.goblin.inference.policy, inference);
    }
  for (const invalid of ["region-oracle", "seed-table", "finite-loss-breakthrough;exit"]) {
    assert.throws(() => compileFeatures(elf.replace("select finite-loss-breakthrough", "select " + invalid), goblin));
  }
});
