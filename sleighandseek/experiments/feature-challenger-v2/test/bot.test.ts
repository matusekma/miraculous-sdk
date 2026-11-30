import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Strategy } from "../src/strategy.ts";
import { Graph } from "../src/graph.ts";
import { featureConfig } from "../src/generated/policies.ts";
import type { Static, Observation, Message } from "../src/types.ts";

const graph = { "0": { "1": 1, "3": 2 }, "1": { "0": 1, "2": 1 },
  "2": { "1": 1, "3": 1 }, "3": { "0": 2, "2": 1 } };
const stat = (side: "elf" | "goblin"): Static => ({ side, graph, n_nodes: 4, my_units: side === "elf" ? [0] : [1, 0],
  t_max: 30, goblin_max_dwell: 3, destroy_ticks: 3, n_roadblocks: 1, slow_ticks: 8, n_slow_tiles: 1,
  ...(side === "elf" ? { gift_dests: { "0": 2, "1": 3 } } : {}) });
const observation = (side: "elf" | "goblin"): Observation => ({ tick: 17, score: 0, roadblocks: [], slow_tiles: [],
  elves: [{ idx: 0, node: 0, transit: null }],
  goblins: [{ idx: 0, node: 2, transit: null, destroy_timer: 0, dwell: 3 },
    { idx: 1, node: null, transit: { frm: 3, to: 0, progress: 1, weight: 2 }, destroy_timer: 0, dwell: 0 }],
  gifts: [{ gid: 0, status: "carried" }, { gid: 1, status: "carried" }],
  ...(side === "elf" ? { carrying: { "0": [1, 0] } } : {}),
  my: side === "elf" ? [{ idx: 0, node: 0, transit: null, legal_targets: [1, 3] }]
    : [{ idx: 1, node: null, transit: { frm: 3, to: 0, progress: 1, weight: 2 }, legal_targets: [] },
      { idx: 0, node: 2, transit: null, legal_targets: [1, 3] }] });

for (const side of ["elf", "goblin"] as const) test(side + " JSONL handshake draft tick and exit smoke", () => {
  const messages: Message[] = [{ type: "init", static: stat(side) }];
  if (side === "elf") messages.push({ type: "loadout", view: { gift_ids: [0, 1], n_elves: 1 } },
    { type: "slow_tiles", view: { n_slow_tiles: 1, slow_ticks: 8, carrying: { "0": [1, 0] } } },
    { type: "elf_starts", view: { n_elves: 1, carrying: { "0": [1, 0] }, goblin_starts: [2, 3], roadblocks: [], default_starts: [0] } });
  else messages.push({ type: "goblin_setup", view: { n_goblins: 2, n_roadblocks: 1, n_elves: 1, default_starts: [2, 3], slow_tiles: [] } });
  messages.push({ type: "obs", obs: observation(side) }, { type: "game_over", result: {} });
  const result = spawnSync(process.execPath, [new URL("../bot.ts", import.meta.url).pathname], {
    input: messages.map(m => JSON.stringify(m)).join("\n") + "\n", encoding: "utf8", timeout: 5000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const replies = result.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.equal(replies.length, messages.length - 1);
  assert.equal(replies[0].type, "ready");
  const action = replies.at(-1);
  assert.equal(action.type, "action"); assert.equal(action.tick, 17);
  assert.equal(action.moves.length, observation(side).my.length);
  action.moves.forEach((move: number | null, i: number) => {
    assert.ok(move === null || observation(side).my[i].legal_targets.includes(move));
  });
  if (side === "goblin") { assert.equal(action.moves[0], null); assert.notEqual(action.moves[1], null); }
});

test("snow changes both directions and roads remain Goblin-only shortcuts", () => {
  const g = new Graph(graph, [1], 8), e = new Graph(graph, [1], 8, [[0, 1]]);
  g.prepare(); e.prepare();
  assert.equal(g.weight(0, 1), 8); assert.equal(g.weight(1, 0), 8);
  assert.equal(e.weight(0, 1), Infinity); assert.equal(e.distance(0, 1), 11);
});

test("draft assigns each gift once, starts legally, and keeps cuts connected", () => {
  const elf = new Strategy(stat("elf"));
  const loadout = elf.loadout({ gift_ids: [0, 1], n_elves: 1 });
  assert.deepEqual(Object.values(loadout).flat().sort(), [0, 1]);
  assert.deepEqual(elf.slowTiles({ n_slow_tiles: 1, slow_ticks: 8, carrying: loadout }), []);
  const goblin = new Strategy(stat("goblin"));
  const setup = goblin.goblinSetup({ n_goblins: 2, n_roadblocks: 1, n_elves: 1, default_starts: [2, 3], slow_tiles: [1] });
  assert.equal(setup.starts.length, 2); assert.ok(setup.roadblocks.length <= 1);
  assert.ok(goblin.elfGraph.distances.every(row => [...row].every(Number.isFinite)));
  const starts = elf.elfStarts({ n_elves: 1, carrying: loadout, goblin_starts: setup.starts, roadblocks: setup.roadblocks,
    default_starts: [0], slow_tiles: [1] });
  assert.ok(starts.every(node => node === 0 || node === 1));
});

test("Goblin depends only on public information", () => {
  const a = new Strategy(stat("goblin")), b = new Strategy({ ...stat("goblin"), gift_dests: { "0": 9999 } });
  assert.deepEqual(a.destinations, {}); assert.deepEqual(b.destinations, {});
  assert.deepEqual(a.moves(observation("goblin")), b.moves(observation("goblin")));
});

test("busy Goblins and transiting units remain inert with arbitrary my order", () => {
  const s = new Strategy(stat("goblin")), obs = observation("goblin");
  obs.goblins[0].destroy_timer = 2;
  assert.deepEqual(s.moves(obs), [null, null]);
});

test("movement is legal and deterministic over repeated fresh state", () => {
  for (const side of ["elf", "goblin"] as const) {
    const a = new Strategy(stat(side)), b = new Strategy(stat(side));
    for (let tick = 0; tick < 30; tick++) {
      const obs = observation(side); obs.tick = tick;
      const moves = a.moves(obs); assert.deepEqual(moves, b.moves(obs));
      moves.forEach((m, i) => assert.ok(m === null || obs.my[i].legal_targets.includes(m)));
    }
  }
});

test("generated runtime closure cannot import compiler or read features", () => {
  const visited = new Set<string>();
  function visit(url: URL): void {
    if (visited.has(url.href)) return; visited.add(url.href);
    const source = readFileSync(url, "utf8");
    assert.doesNotMatch(source, /node:fs|features\/|tools\/|compileFeature/);
    for (const match of source.matchAll(/from "([^"]+)"/g)) if (match[1].startsWith(".")) visit(new URL(match[1], url));
  }
  visit(new URL("../bot.ts", import.meta.url));
  assert.ok(visited.size >= 7);
  assert.equal(featureConfig.elf.movement.policy, "loss-budget");
});
