import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { Graph } from "../src/graph.ts";
import { roadblocks, shortcutRoadblocks, protectedSpine } from "../src/draft.ts";
import { featureConfig } from "../src/generated/feature-config.ts";
import type { StrategyConfig } from "../src/policy.ts";
import { readFileSync } from "node:fs";
import { compileFeatures } from "../tools/compiler.ts";
import { Strategy } from "../src/strategy.ts";
import type { Observation, Static } from "../src/types.ts";

function grid(size: number): Record<string, Record<string, number>> {
  const graph: Record<string, Record<string, number>> = {};
  for (let u = 0; u < size * size; u++) {
    graph[u] = {};
    for (const v of [u - size, u + size, ...(u % size ? [u - 1] : []), ...(u % size + 1 < size ? [u + 1] : [])]) {
      if (v >= 0 && v < size * size) graph[u][v] = 1;
    }
  }
  return graph;
}
function stat(side: "elf" | "goblin"): Static {
  return { side, graph: grid(4), n_nodes: 16, my_units: side === "elf" ? [0, 1] : [0, 1, 2],
    t_max: 100, destroy_ticks: 3, goblin_max_dwell: 3, n_roadblocks: 3, n_slow_tiles: 3, slow_ticks: 8,
    ...(side === "elf" ? { gift_dests: { 0: 5, 1: 7, 2: 10, 3: 15 } } : {}) };
}
function obs(side: "elf" | "goblin"): Observation {
  const elves = [{ idx: 0, node: 0, transit: null }, { idx: 1, node: null,
    transit: { frm: 14, to: 15, progress: 2, weight: 8 } }];
  const goblins = [{ idx: 0, node: 6, transit: null, destroy_timer: 0, dwell: 3 },
    { idx: 1, node: 15, transit: null, destroy_timer: 0, dwell: 0 },
    { idx: 2, node: 3, transit: null, destroy_timer: 2, dwell: 0 }];
  const my = side === "elf"
    ? [{ ...elves[1], legal_targets: [] }, { ...elves[0], legal_targets: [1, 4] }]
    : goblins.map(g => ({ ...g, legal_targets: Object.keys(grid(4)[g.node]).map(Number) }));
  return { tick: 37, score: 0, my, elves, goblins, gifts: [0, 1, 2, 3].map(gid => ({ gid, status: "carried" })),
    roadblocks: [], slow_tiles: [], ...(side === "elf" ? { carrying: { 0: [0, 1], 1: [2, 3] } } : {}) };
}

test("weighted paths count both endpoints' slow tiles and exclude roadblocks", () => {
  const graph = new Graph({ 0: { 1: 1, 2: 2 }, 1: { 0: 1, 2: 1 }, 2: { 0: 2, 1: 1 } }, [1], 8, [[0, 2]]);
  graph.prepare(true);
  assert.equal(graph.distance(0, 2), 16);
  assert.equal(graph.weight(0, 1), 8);
  assert.equal(graph.weight(1, 0), 8);
  assert.deepEqual(graph.path(0, 2), [0, 1, 2]);
});

test("roadblocks preserve connectivity, respect budgets, and leave tree bridges alone", () => {
  const graph = new Graph(grid(5));
  graph.prepare(true);
  const blocks = shortcutRoadblocks(graph, 9);
  assert.ok(blocks.length > 0 && blocks.length <= 9);
  assert.equal(new Set(blocks.map(([a, b]) => Graph.key(a, b))).size, blocks.length);
  const pruned = new Graph(grid(5), [], 1, blocks);
  assert.ok([...pruned.search(0).distance].every(Number.isFinite));
  const tree = new Graph({ 0: { 1: 1 }, 1: { 0: 1, 2: 1 }, 2: { 1: 1 } });
  tree.prepare(true);
  assert.deepEqual(roadblocks(tree, 3), []);
  assert.deepEqual(shortcutRoadblocks(tree, 3), []);
});

test("Elf loadout is complete and slow tiles never touch its planned route spine", () => {
  const config: StrategyConfig = structuredClone(featureConfig);
  config.elf.slow_tiles.policy = "protected-spine";
  const bot = new Strategy(stat("elf"), config);
  const loadout = bot.loadout({ gift_ids: [3, 1, 2, 0], n_elves: 2 });
  assert.deepEqual(Object.values(loadout).flat().sort(), [0, 1, 2, 3]);
  assert.equal(Object.keys(loadout).length, 2);
  const tiles = bot.slowTiles({ n_slow_tiles: 3, slow_ticks: 8, carrying: loadout });
  const protectedNodes = protectedSpine(bot.base, bot.routes, bot.destinations);
  assert.ok(tiles.length > 0 && tiles.length <= 3);
  assert.equal(new Set(tiles).size, tiles.length);
  assert.ok(tiles.every(t => !protectedNodes.has(t)));
  const slowed = new Graph(bot.stat.graph, tiles, 8);
  slowed.prepare();
  for (const route of Object.values(bot.routes)) {
    for (let i = 1; i < route.length; i++) {
      const a = bot.destinations[route[i - 1]], b = bot.destinations[route[i]];
      assert.equal(slowed.distance(a, b), bot.base.distance(a, b));
    }
  }
});

test("Elf starts exclude every gift and Goblin start after blocked-road draft", () => {
  const bot = new Strategy(stat("elf"));
  const carrying = bot.loadout({ gift_ids: [0, 1, 2, 3], n_elves: 2 });
  const starts = bot.elfStarts({ n_elves: 2, carrying, goblin_starts: [0, 6, 9], roadblocks: [[0, 1]],
    default_starts: [2, 3], slow_tiles: [12] });
  assert.equal(starts.length, 2);
  assert.ok(starts.every(s => ![0, 5, 6, 7, 9, 10, 15].includes(s)));
  assert.equal(bot.elfGraph.weight(0, 1), Infinity);
});

test("Goblin setup uses only public state and is deterministic", () => {
  const view = { n_goblins: 3, n_roadblocks: 3, n_elves: 2, default_starts: [0, 1, 2], slow_tiles: [8] };
  const a = new Strategy(stat("goblin")), b = new Strategy(stat("goblin"));
  assert.deepEqual(a.destinations, {});
  assert.deepEqual(a.goblinSetup(view), b.goblinSetup(view));
});

test("moves stay legal in my-unit order, transit stays inert, and Goblins counter oncoming Elves", () => {
  const elf = new Strategy(stat("elf"));
  const elfObs = obs("elf");
  const moves = elf.moves(elfObs);
  assert.equal(moves[0], null);
  assert.ok(elfObs.my[1].legal_targets.includes(moves[1]!));
  const goblin = new Strategy(stat("goblin"));
  const gobObs = obs("goblin");
  const chase = goblin.moves(gobObs);
  assert.equal(chase[1], 14);
  assert.equal(chase[2], null);
  assert.notEqual(chase[0], null);
  for (let i = 0; i < chase.length; i++) assert.ok(chase[i] === null || gobObs.my[i].legal_targets.includes(chase[i]!));
});

test("feature choices change loadout and snow behavior rather than metadata", () => {
  const elf = readFileSync(new URL("../features/elf.feature", import.meta.url), "utf8");
  const goblin = readFileSync(new URL("../features/goblin.feature", import.meta.url), "utf8");
  const changed = compileFeatures(elf.replace("clustered-routes", "round-robin")
    .replace("secret-clear", "protected-spine"), goblin);
  const baseline = new Strategy(stat("elf"));
  const alternate = new Strategy(stat("elf"), changed);
  const view = { gift_ids: [0, 1, 2, 3], n_elves: 2 };
  assert.notDeepEqual(baseline.loadout(view), alternate.loadout(view));
  const snow = { n_slow_tiles: 3, slow_ticks: 8, carrying: baseline.loadout(view) };
  assert.deepEqual(baseline.slowTiles(snow), []);
  assert.ok(alternate.slowTiles(snow).length > 0);
});

test("compiled movement policies dispatch distinct Elf and Goblin implementations", () => {
  const elfSource = readFileSync(new URL("../features/elf.feature", import.meta.url), "utf8");
  const goblinSource = readFileSync(new URL("../features/goblin.feature", import.meta.url), "utf8");
  for (const side of ["elf", "goblin"] as const) {
    for (const alternate of [false, true]) {
      const config = compileFeatures(
        alternate ? elfSource.replace("temporal-evasion", "local-evasion") : elfSource,
        alternate ? goblinSource.replace("timed-interception", "centrality-pursuit") : goblinSource);
      const bot = new Strategy(stat(side), config);
      let selected = "";
      bot.temporalElfMoves = () => { selected = "temporal"; return [null, null]; };
      bot.elfMoves = () => { selected = "local"; return [null, null]; };
      bot.interceptionMoves = () => { selected = "timed"; return [null, null, null]; };
      bot.goblinMoves = () => { selected = "centrality"; return [null, null, null]; };
      bot.moves(obs(side));
      assert.equal(selected, side === "elf" ? alternate ? "local" : "temporal" : alternate ? "centrality" : "timed");
    }
  }
});

test("Goblin policy ignores accidentally supplied secret destination and ownership fields", () => {
  const a = new Strategy(stat("goblin"));
  const b = new Strategy({ ...stat("goblin"), gift_dests: { 0: 0, 1: 1 } });
  const publicObs = obs("goblin");
  const polluted = { ...publicObs, gifts: publicObs.gifts.map(gift => ({ ...gift, dest: 0, owner: 1 })),
    carrying: { 0: [0, 1, 2, 3] } };
  assert.deepEqual(a.moves(publicObs), b.moves(polluted));
  assert.deepEqual(b.destinations, {});
});

test("temporal Elf routing rejects opposite-road crossing when a safe branch delivers", () => {
  const raw = { 0: { 1: 3, 2: 1 }, 1: { 0: 3, 3: 1 }, 2: { 0: 1, 3: 1 }, 3: { 1: 1, 2: 1 } };
  const bot = new Strategy({ ...stat("elf"), graph: raw, n_nodes: 4, my_units: [0], gift_dests: { 0: 3 } });
  const observation: Observation = { tick: 0, score: 0, roadblocks: [], carrying: { 0: [0] },
    gifts: [{ gid: 0, status: "carried", dest: 3 }], elves: [{ idx: 0, node: 0, transit: null }],
    goblins: [{ idx: 0, node: null, transit: { frm: 1, to: 0, progress: 1, weight: 3 }, destroy_timer: 0, dwell: 0 }],
    my: [{ idx: 0, node: 0, transit: null, legal_targets: [1, 2] }] };
  assert.deepEqual(bot.moves(observation), [2]);
});

test("bot runtime dependency tree excludes feature files and the static compiler", () => {
  const visited = new Set<string>();
  const visit = (url: URL) => {
    if (visited.has(url.href)) return;
    visited.add(url.href);
    const source = readFileSync(url, "utf8");
    assert.doesNotMatch(source, /node:fs|readFile|compiler\.ts|\.feature/);
    for (const match of source.matchAll(/import (?!type)[^;]*?from "(\.[^"]+)"/g)) {
      visit(new URL(match[1], url));
    }
  };
  visit(new URL("../bot.ts", import.meta.url));
  assert.ok([...visited].some(path => path.endsWith("generated/feature-config.ts")));
});

for (const side of ["elf", "goblin"] as const) {
  test("JSONL protocol smoke: " + side, () => {
    const messages: unknown[] = [{ type: "init", static: stat(side) }];
    if (side === "elf") {
      messages.push({ type: "loadout", view: { gift_ids: [0, 1, 2, 3], n_elves: 2 } },
        { type: "slow_tiles", view: { n_slow_tiles: 3, slow_ticks: 8, carrying: { 0: [0, 1], 1: [2, 3] } } },
        { type: "elf_starts", view: { n_elves: 2, carrying: { 0: [0, 1], 1: [2, 3] }, goblin_starts: [6, 15, 3],
          roadblocks: [], slow_tiles: [], default_starts: [0, 14] } });
    } else messages.push({ type: "goblin_setup", view: { n_goblins: 3, n_roadblocks: 3,
      n_elves: 2, default_starts: [6, 15, 3], slow_tiles: [] } });
    const observation = obs(side);
    messages.push({ type: "obs", obs: observation }, { type: "obs", obs: { ...observation, tick: 41 } },
      { type: "game_over", result: {} });
    const run = spawnSync(process.execPath, [fileURLToPath(new URL("../bot.ts", import.meta.url))],
      { input: messages.map(m => JSON.stringify(m)).join("\n") + "\n", encoding: "utf8", timeout: 5000 });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, "");
    const replies = run.stdout.trim().split("\n").map(line => JSON.parse(line));
    assert.equal(replies.length, messages.length - 1);
    assert.equal(replies[0].type, "ready");
    const actions = replies.filter(r => r.type === "action");
    assert.deepEqual(actions.map(a => a.tick), [37, 41]);
    for (const action of actions) {
      assert.equal(action.moves.length, observation.my.length);
      action.moves.forEach((move: number | null, i: number) =>
        assert.ok(move === null || (Number.isInteger(move) && observation.my[i].legal_targets.includes(move))));
    }
  });
}
