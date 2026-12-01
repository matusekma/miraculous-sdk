import test from "node:test";
import assert from "node:assert/strict";
import { GoblinController } from "../src/goblin.ts";
import type { PublicObservation } from "../src/goblin.ts";
import { Graph } from "../src/graph.ts";
import { featureConfig } from "../src/generated/feature-config.ts";
import type { StrategyConfig } from "../src/policy.ts";

function controller(): GoblinController {
  const graph = new Graph({ 0: { 1: 1, 3: 4 }, 1: { 0: 1, 2: 1 }, 2: { 1: 1, 3: 1 }, 3: { 0: 4, 2: 1 } });
  graph.prepare();
  const config: StrategyConfig["goblin"] = { ...structuredClone(featureConfig.goblin),
    movement: { ...featureConfig.goblin.movement, policy: "public-empty-assignment", max_empty_elves: 2 } };
  return new GoblinController(graph, graph, 200, 3, config);
}
function observation(tick: number, elfNode: number | null, goblinNode: number | null, timer = 0): PublicObservation {
  const goblin = { idx: 0, node: goblinNode, transit: null, destroy_timer: timer, dwell: 0 };
  return { tick, score: 0, elves: [{ idx: 0, node: elfNode, transit: null }, { idx: 1, node: 2, transit: null }],
    goblins: [goblin], my: [{ ...goblin, legal_targets: goblinNode === null ? [] : [1, 3] }] };
}
test("empty inference requires consecutive observations and an active failed catch", () => {
  for (const [beforeTimer, afterTimer, gap, expected] of [[0, 0, 1, true], [0, 3, 1, false], [1, 0, 1, false], [0, 0, 2, false]] as const) {
    const bot = controller();
    bot.observe(observation(10, 0, 0, beforeTimer));
    assert.equal(bot.empty.size, 0);
    bot.observe(observation(10 + gap, 1, 3, afterTimer));
    assert.equal(bot.empty.has(0), expected);
  }
});
test("arrival-departure overlap and one-tick swap are failed catch witnesses", () => {
  for (const [elfBefore, elfAfter, goblinBefore, goblinAfter] of [[0, 1, 2, 0], [0, 1, 1, 0], [3, 2, 1, 2]]) {
    const bot = controller();
    bot.observe(observation(5, elfBefore, goblinBefore));
    bot.observe(observation(6, elfAfter, goblinAfter));
    assert.ok(bot.empty.has(0));
  }
});
test("unrelated occupied nodes and mid-road endpoints are not catch witnesses", () => {
  const bot = controller();
  const before = observation(10, null, null), after = observation(11, null, null);
  before.elves[0].transit = { frm: 0, to: 3, progress: 1, weight: 4 };
  after.elves[0].transit = { frm: 0, to: 3, progress: 2, weight: 4 };
  before.goblins[0].transit = { frm: 0, to: 3, progress: 1, weight: 4 };
  after.goblins[0].transit = { frm: 0, to: 3, progress: 2, weight: 4 };
  bot.observe(before); bot.observe(after);
  assert.equal(bot.empty.size, 0);
});
test("proven empty elves stay excluded from forecasts and immediate pursuit", () => {
  const bot = controller();
  bot.observe(observation(0, 0, 0)); bot.observe(observation(1, 1, 3));
  const obs = observation(2, 1, 0);
  bot.observe(obs);
  assert.ok(bot.tasks(obs).every(task => task.elf !== 0));
  assert.ok(bot.empty.has(0));
  bot.empty.add(1);
  assert.deepEqual(bot.moves(obs), [1]);
});
test("compiled public-assignment selection retains the baseline inference behavior", () => {
  const bot = controller();
  bot.config.movement.policy = "public-assignment";
  bot.observe(observation(0, 0, 0)); bot.observe(observation(1, 1, 3));
  assert.equal(bot.empty.size, 0);
  assert.ok(bot.tasks(observation(2, 1, 0)).some(task => task.elf === 0));
});

test("compiled empty inference cap preserves baseline forecasts in larger teams", () => {
  for (const count of [1, 2, 3, 4]) {
    const bot = controller();
    const before = observation(10, 0, 0), after = observation(11, 1, 3);
    before.elves = Array.from({ length: count }, (_, idx) => ({ idx, node: idx ? 2 : 0, transit: null }));
    after.elves = Array.from({ length: count }, (_, idx) => ({ idx, node: idx ? 2 : 1, transit: null }));
    bot.observe(before); bot.observe(after);
    assert.equal(bot.empty.has(0), count <= 2);
    assert.equal(bot.tasks(after).some(task => task.elf === 0), count > 2);
    if (count > 2) {
      const baseline = controller();
      baseline.config.movement.policy = "public-assignment";
      baseline.observe(before); baseline.observe(after);
      assert.deepEqual(bot.moves(after), baseline.moves(after));
    }
  }
});
test("numeric feature cap changes live inference at the boundary and zero disables it", () => {
  for (const cap of [0, 1, 2, 4]) {
    const bot = controller();
    bot.config = { ...bot.config, movement: { ...bot.config.movement, max_empty_elves: cap } };
    bot.observe(observation(0, 0, 0)); bot.observe(observation(1, 1, 3));
    assert.equal(bot.empty.has(0), cap >= 2);
  }
});
test("remaining cargo receives all distributed assignment slots after decoy exclusion", () => {
  const bot = controller();
  bot.empty.add(0);
  const obs = observation(2, 1, 0);
  const second = { idx: 1, node: 3, transit: null, destroy_timer: 0, dwell: 3 };
  obs.goblins.push(second);
  obs.my.push({ ...second, legal_targets: [0, 2] });
  bot.observe(obs);
  const tasks = bot.tasks(obs), allocation = bot.assignTasks(obs, tasks);
  assert.equal(allocation.size, 2);
  assert.ok([...allocation.values()].every(task => task.elf === 1));
  const choices = bot.moves(obs);
  choices.forEach((move, i) => assert.ok(move !== null && obs.my[i].legal_targets.includes(move)));
});
test("weighted public forecasts include committed transit time and blocked Elf detours", () => {
  const bot = controller();
  const obs = observation(30, null, 0);
  obs.elves = [{ idx: 0, node: null, transit: { frm: 0, to: 3, progress: 1, weight: 4 } }];
  bot.observe(obs);
  const tasks = bot.tasks(obs);
  assert.equal(tasks[0].node, 3);
  assert.equal(tasks[0].eta, 3);
  assert.equal(tasks.find(task => task.node === 2)!.eta, 4);
  assert.equal(tasks.find(task => task.node === 0)!.eta, 7);
  bot.evader = new Graph({ 0: { 1: 1, 3: 4 }, 1: { 0: 1, 2: 1 }, 2: { 1: 1, 3: 1 }, 3: { 0: 4, 2: 1 } }, [], 1, [[2, 3]]);
  bot.evader.prepare();
  assert.equal(bot.tasks(obs).find(task => task.node === 2)!.eta, 9);
});
test("empty-team fallback still leaves at the dwell limit and ignores busy hunters", () => {
  const bot = controller();
  bot.empty.add(0); bot.empty.add(1);
  const obs = observation(9, 1, 0);
  obs.goblins[0].dwell = 3;
  assert.deepEqual(bot.moves(obs), [1]);
  obs.goblins[0].destroy_timer = 2;
  assert.deepEqual(bot.moves(obs), [null]);
});
