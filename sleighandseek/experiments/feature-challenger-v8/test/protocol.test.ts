import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { Strategy } from "../src/strategy.ts";
import { elfMode, ElfController } from "../src/elf.ts";
import { goblinMode } from "../src/goblin.ts";
import { Graph } from "../src/graph.ts";
import { featureConfig } from "../src/generated/feature-config.ts";
import type { StrategyConfig } from "../src/policy.ts";
import type { Observation, Static } from "../src/types.ts";

const graph = { 0: { 1: 1, 3: 2 }, 1: { 0: 1, 2: 2, 4: 3 }, 2: { 1: 2, 5: 2 },
  3: { 0: 2, 4: 1 }, 4: { 1: 3, 3: 1, 5: 1 }, 5: { 2: 2, 4: 1 } };
function stat(side: "elf" | "goblin"): Static {
  return { side, graph, n_nodes: 6, my_units: side === "elf" ? [1, 0] : [0, 1], t_max: 200,
    destroy_ticks: 3, goblin_max_dwell: 3, n_roadblocks: 1, n_slow_tiles: 1, slow_ticks: 8,
    ...(side === "elf" ? { gift_dests: { 0: 2, 1: 5 } } : {}) };
}
const positions = [{ idx: 0, node: 0, transit: null }, { idx: 1, node: 3, transit: null }];
function observation(side: "elf" | "goblin"): Observation {
  const goblins = [{ idx: 0, node: 4, transit: null, dwell: 3, destroy_timer: 0 },
    { idx: 1, node: null, transit: { frm: 1, to: 2, progress: 1, weight: 2 }, dwell: 0, destroy_timer: 0 }];
  return { tick: 7, score: 0, elves: positions, goblins, gifts: [], roadblocks: [], slow_tiles: [],
    ...(side === "elf" ? { carrying: { 0: [0], 1: [1] } } : {}),
    my: side === "elf" ? [{ ...positions[1], legal_targets: [0, 4] }, { ...positions[0], legal_targets: [1, 3] }]
      : [{ ...goblins[0], legal_targets: [1, 3, 5] }, { ...goblins[1], legal_targets: [] }] };
}
function drafted(side: "elf" | "goblin"): Strategy {
  const strategy = new Strategy(stat(side));
  if (side === "elf") strategy.elfStarts({ n_elves: 2, carrying: { 0: [0], 1: [1] }, goblin_starts: [4, 1], roadblocks: [], default_starts: [0, 3] });
  else strategy.goblinSetup({ n_elves: 2, n_goblins: 2, n_roadblocks: 0, default_starts: [4, 1] });
  return strategy;
}
for (const side of ["elf", "goblin"] as const) test(side + " JSONL smoke echoes every tick and exits cleanly", () => {
  const messages: unknown[] = [{ type: "init", static: stat(side) }];
  if (side === "elf") messages.push({ type: "loadout", view: { gift_ids: [0, 1], n_elves: 2 } },
    { type: "slow_tiles", view: { n_slow_tiles: 1, slow_ticks: 8, carrying: { 0: [0], 1: [1] } } },
    { type: "elf_starts", view: { n_elves: 2, carrying: { 0: [0], 1: [1] }, goblin_starts: [4, 1], roadblocks: [], default_starts: [0, 3] } });
  else messages.push({ type: "goblin_setup", view: { n_elves: 2, n_goblins: 2, n_roadblocks: 0, default_starts: [4, 1] } });
  for (const tick of [7, 8, 99]) messages.push({ type: "obs", obs: { ...observation(side), tick } });
  messages.push({ type: "game_over", result: {} }, { type: "obs", obs: observation(side) });
  const process = spawnSync(globalThis.process.execPath, [new URL("../bot.ts", import.meta.url).pathname],
    { input: messages.map(x => JSON.stringify(x)).join("\n") + "\n", encoding: "utf8", timeout: 5000 });
  assert.equal(process.status, 0); assert.equal(process.stderr, "");
  const replies = process.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.equal(replies[0].type, "ready");
  assert.equal(replies.length, side === "elf" ? 7 : 5);
  const actions = replies.filter(reply => reply.type === "action");
  assert.deepEqual(actions.map(reply => reply.tick), [7, 8, 99]);
  for (const action of actions) {
    assert.equal(action.moves.length, 2);
    action.moves.forEach((move: number | null, i: number) => assert.ok(move === null || observation(side).my[i].legal_targets.includes(move)));
  }
});
test("move ordering follows obs.my, transit is inert, dwell limit is respected", () => {
  for (const side of ["elf", "goblin"] as const) {
    const strategy = drafted(side), obs = observation(side), moves = strategy.moves(obs);
    moves.forEach((move, i) => assert.ok(move === null || obs.my[i].legal_targets.includes(move)));
    if (side === "goblin") { assert.notEqual(moves[0], null); assert.equal(moves[1], null); }
  }
});
test("Goblin never accesses private cargo destinations ownership or gift fields", () => {
  const strategy = drafted("goblin"), obs = observation("goblin");
  for (const key of ["gift_dests", "carrying", "gifts"]) Object.defineProperty(obs, key, { get() { throw new Error("private " + key); } });
  for (const elf of obs.elves) Object.defineProperty(elf, "carry_count", { get() { throw new Error("private count"); }, configurable: true });
  assert.doesNotThrow(() => strategy.moves(obs));
  assert.deepEqual(strategy.destinations, {});
});
test("feature selectors transition modes using their ordered legal-state metrics", () => {
  const elf = { cargo: 3, remaining: 150, goal_time_ratio: 30, stalled: 0, threat_margin: 25, danger: 25, detour: 1 };
  assert.equal(elfMode(elf, featureConfig.elf), "cruise");
  assert.equal(elfMode({ ...elf, cargo: 0 }, featureConfig.elf), "decoy");
  assert.equal(elfMode({ ...elf, cargo: 0, remaining: 0 }, featureConfig.elf), "decoy");
  assert.equal(elfMode({ ...elf, remaining: 100 }, featureConfig.elf), "sprint");
  assert.equal(elfMode({ ...elf, goal_time_ratio: 1.8 }, featureConfig.elf), "sprint");
  assert.equal(elfMode({ ...elf, stalled: 14 }, featureConfig.elf), "recover");
  assert.equal(elfMode({ ...elf, threat_margin: 9 }, featureConfig.elf), "evade");
  assert.equal(elfMode({ ...elf, danger: 17, detour: 1.4 }, featureConfig.elf), "evade");
  const goblin = { remaining: 150, repetitions: 0, commitment: 0, shortcut: 0, elapsed: 1 };
  assert.equal(goblinMode(goblin, featureConfig.goblin), "contain");
  assert.equal(goblinMode({ ...goblin, elapsed: 26, commitment: 2 }, featureConfig.goblin), "intercept");
  assert.equal(goblinMode({ ...goblin, repetitions: 3 }, featureConfig.goblin), "sweep");
  assert.equal(goblinMode({ ...goblin, remaining: 100, repetitions: 3 }, featureConfig.goblin), "finish");
});
test("opposite-road crossing uses compiled finite loss and ignores busy Goblins", () => {
  const g = new Graph(graph); g.prepare();
  const controller = new ElfController(g, g, { 0: 2 }, 200, featureConfig.elf);
  const edge = g.adj[0].find(e => e.to === 1)!;
  const goblin = { idx: 0, node: null, transit: { frm: 1, to: 0, progress: 0, weight: 1 }, destroy_timer: 0, dwell: 0 };
  assert.equal(controller.crossing(0, edge, [goblin]), featureConfig.elf.movement.loss + 30);
  assert.equal(controller.crossing(0, edge, [{ ...goblin, destroy_timer: 2 }]), 0);
});
test("compiled selector thresholds alter live mode decisions", () => {
  const signals = { cargo: 3, remaining: 110, goal_time_ratio: 30, stalled: 0, threat_margin: 12, danger: 12, detour: 1 };
  assert.equal(elfMode(signals, featureConfig.elf), "cruise");
  const config: StrategyConfig["elf"] = structuredClone(featureConfig.elf);
  config.mode_selector.find(rule => rule.mode === "sprint")!.conditions[0].value = 110;
  assert.equal(elfMode(signals, config), "sprint");
});
test("Goblin construction ignores even injected destination getters", () => {
  const publicStatic = stat("goblin");
  Object.defineProperty(publicStatic, "gift_dests", { get() { throw new Error("hidden destinations"); } });
  assert.doesNotThrow(() => new Strategy(publicStatic));
});
test("per-tick route expansions stay within configured deterministic limit", () => {
  const strategy = drafted("elf"); strategy.moves(observation("elf"));
  assert.ok(strategy.elf!.expansions <= 2 * featureConfig.elf.movement.expansions);
});
test("runtime imports are contained and never parse feature files or use fs", () => {
  const root = new URL("../", import.meta.url);
  const visit = (folder: URL): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? visit(new URL(entry.name + "/", folder)) : entry.name.endsWith(".ts") ? [new URL(entry.name, folder).pathname] : []);
  for (const file of [new URL("bot.ts", root).pathname, ...visit(new URL("src/", root))]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /node:fs|readFile|\.feature["']/);
    for (const match of source.matchAll(/from ["']([^"']+)["']/g)) {
      if (match[1].startsWith("node:")) continue;
      assert.ok(new URL(match[1], "file://" + file).pathname.startsWith(root.pathname));
    }
  }
});
