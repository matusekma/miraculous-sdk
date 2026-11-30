import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Graph, MinHeap } from "../src/graph.ts";
import { ElfStrategy } from "../src/elf.ts";
import { GoblinStrategy } from "../src/goblin.ts";
import type { ElfObservation, Goblin, Position, Unit, VisibleObservation } from "../src/types.ts";

const raw = {
  "0": { "1": 1, "3": 1 }, "1": { "0": 1, "2": 1 },
  "2": { "1": 1, "3": 1 }, "3": { "0": 1, "2": 1 },
};
const entry = fileURLToPath(new URL("../bot.ts", import.meta.url));
const position = (idx: number, node: number | null): Position => ({ idx, node, transit: null });
const unit = (idx: number, node: number | null, targets: number[]): Unit => ({ ...position(idx, node), legal_targets: targets });
const enemy = (node: number | null, timer = 0): Goblin => ({ ...position(0, node), destroy_timer: timer, dwell: 0 });
const observation = (my: Unit[], goblins: Goblin[]): ElfObservation => ({
  tick: 1, my, elves: my, goblins, carrying: { "0": [0] }, roadblocks: [], slow_tiles: [],
});

function protocol(messages: unknown[]): { replies: any[]; stderr: string } {
  const result = spawnSync(process.execPath, [entry], {
    input: messages.map(message => JSON.stringify(message)).join("\n") + "\n", encoding: "utf8", timeout: 10000,
  });
  assert.equal(result.status, 0, result.stderr);
  return { replies: result.stdout.trim().split("\n").map(line => JSON.parse(line)), stderr: result.stderr };
}

function legal(moves: (number | null)[], units: Unit[]): void {
  assert.equal(moves.length, units.length);
  for (let index = 0; index < units.length; index++) {
    assert(moves[index] === null || (Number.isInteger(moves[index]) && units[index].legal_targets.includes(moves[index]!)));
  }
}

test("heap returns increasing costs, including ties and final element", () => {
  const heap = new MinHeap();
  for (const cost of [8, 3, 5, 1, 1, 13, 0]) heap.push(cost, cost);
  const costs = [];
  let item;
  while ((item = heap.pop()) !== null) costs.push(item[1]);
  assert.deepEqual(costs, [0, 1, 1, 3, 5, 8, 13]);
});

test("distances apply slow weights and Elf-only blocks without mutating input", () => {
  const graph = new Graph(raw, 4);
  assert.equal(graph.distances(0)[2], 2);
  graph.configure([1], 8, [[0, 3]]);
  assert.equal(graph.weight(0, 1), 8);
  assert.equal(graph.weight(0, 3), Infinity);
  assert.equal(graph.distances(0)[2], 16);
  assert.equal(raw["0"]["1"], 1);
  assert.deepEqual([...graph.arrivals([[0, 3], [2, 1]])], [3, 9, 1, 2]);
});

test("Elf routes to carried destinations, not lost gifts, and empty or in-transit Elves stay", () => {
  const graph = new Graph(raw, 4);
  const elf = new ElfStrategy(graph, new Graph(raw, 4), { "0": 1, "1": 3 }, 100);
  const obs = observation([unit(0, 0, [1, 3])], []);
  assert.deepEqual(elf.moves(obs), [1]);
  obs.carrying = { "0": [1] };
  assert.deepEqual(elf.moves(obs), [3]);
  obs.carrying = { "0": [] };
  assert.deepEqual(elf.moves(obs), [null]);
  obs.carrying = { "0": [0] };
  obs.my = [{ ...unit(0, null, []), transit: { frm: 0, to: 1, progress: 1, weight: 2 } }];
  assert.deepEqual(elf.moves(obs), [null]);
});

test("Elf avoids an active Goblin and opposite transit but uses a busy Goblin's route", () => {
  const obs = observation([unit(0, 0, [1, 3])], [enemy(1)]);
  const make = () => new ElfStrategy(new Graph(raw, 4), new Graph(raw, 4), { "0": 2 }, 1000);
  assert.deepEqual(make().moves(obs), [3]);
  obs.goblins = [enemy(1, 3)];
  const busyRoute = new ElfStrategy(new Graph(raw, 4), new Graph(raw, 4), { "0": 1 }, 1000);
  assert.deepEqual(busyRoute.moves(obs), [1]);
  obs.goblins = [{ ...enemy(null), transit: { frm: 1, to: 0, weight: 4, progress: 1 } }];
  assert.deepEqual(make().moves(obs), [3]);
});

test("draft partitions every gift exactly once and starts exclude all gifts and Goblins", () => {
  const graph = new Graph(raw, 4);
  const elf = new ElfStrategy(graph, new Graph(raw, 4), { "0": 1, "1": 2 }, 100);
  const loadout = elf.loadout([0, 1], 2);
  assert.deepEqual(Object.values(loadout).flat().sort(), [0, 1]);
  assert.equal(Object.keys(loadout).length, 2);
  const starts = elf.starts({ n_elves: 2, carrying: loadout, goblin_starts: [0], roadblocks: [] });
  assert.deepEqual(starts, [3, 3]);
});

test("Goblin intercepts a visible road, pursues a node, and never camps past dwell limit", () => {
  const graph = new Graph(raw, 4);
  const make = () => new GoblinStrategy(graph, 3);
  const obs: VisibleObservation = {
    tick: 7, my: [unit(0, 2, [1, 3])], elves: [{ ...position(0, null), transit: { frm: 1, to: 2, progress: 1, weight: 4 } }],
    goblins: [{ ...enemy(2), dwell: 3 }], roadblocks: [],
  };
  assert.deepEqual(make().moves(obs), [1]);
  obs.my = [unit(0, 0, [1, 3])];
  obs.goblins = [enemy(0)];
  obs.elves = [position(0, 1)];
  assert.deepEqual(make().moves(obs), [1]);
  obs.elves = [position(0, 0)];
  obs.goblins[0].dwell = 3;
  const moves = make().moves(obs);
  legal(moves, obs.my);
  assert.notEqual(moves[0], null);
  obs.goblins[0].destroy_timer = 1;
  assert.deepEqual(make().moves(obs), [null]);
});

test("Elf JSONL covers the complete handshake and draft and echoes nonconsecutive ticks", () => {
  const stat = { side: "elf", n_nodes: 4, graph: raw, gift_dests: { "0": 1, "1": 2 }, t_max: 1000,
    my_units: [0], goblin_max_dwell: 3, slow_ticks: 8 };
  const obs = observation([unit(0, 0, [1, 3])], [enemy(2)]);
  const messages = [
    { type: "init", static: stat }, { type: "loadout", view: { gift_ids: [0, 1], n_elves: 1 } },
    { type: "slow_tiles", view: { n_slow_tiles: 2 } },
    { type: "elf_starts", view: { n_elves: 1, carrying: { "0": [0, 1] }, goblin_starts: [2], roadblocks: [], slow_tiles: [] } },
    { type: "obs", obs }, { type: "obs", obs: { ...obs, tick: 19 } }, { type: "game_over", result: {} },
  ];
  const { replies, stderr } = protocol(messages);
  assert.equal(stderr, "");
  assert.deepEqual(replies.map(reply => reply.type), ["ready", "loadout", "slow_tiles", "elf_starts", "action", "action"]);
  assert.deepEqual(replies[2].tiles, []);
  assert.deepEqual(replies.slice(4).map(reply => reply.tick), [1, 19]);
  for (const reply of replies.slice(4)) legal(reply.moves, obs.my);
  assert(!replies[3].starts.some((node: number) => [1, 2].includes(node)));
});

test("Goblin JSONL works with no Elf secrets and cannot depend on injected secrets", () => {
  const stat = { side: "goblin", n_nodes: 4, graph: raw, t_max: 1000, my_units: [0, 1], goblin_max_dwell: 3, slow_ticks: 8 };
  const obs = { tick: 4, my: [unit(0, 0, [1, 3]), unit(1, null, [])], elves: [position(0, 2)],
    goblins: [enemy(0), { ...enemy(null), idx: 1, transit: { frm: 1, to: 2, weight: 8, progress: 2 } }],
    roadblocks: [[0, 1]], slow_tiles: [1] };
  const messages = [
    { type: "init", static: stat }, { type: "goblin_setup", view: { n_goblins: 2, n_roadblocks: 1, slow_tiles: [1] } },
    { type: "obs", obs }, { type: "game_over", result: {} },
  ];
  const normal = protocol(messages);
  assert.equal(normal.stderr, "");
  assert.deepEqual(normal.replies.map(reply => reply.type), ["ready", "goblin_setup", "action"]);
  assert.equal(normal.replies[1].starts.length, 2);
  assert.deepEqual(normal.replies[1].roadblocks, []);
  assert.equal(normal.replies[2].tick, 4);
  legal(normal.replies[2].moves, obs.my);
  messages[0].static = { ...stat, gift_dests: { "99": 0 } } as typeof stat;
  messages[2].obs = { ...obs, carrying: { "0": [99] }, gifts: [{ gid: 99, dest: 0, owner: 0 }] } as typeof obs;
  assert.deepEqual(protocol(messages).replies, normal.replies);
});
