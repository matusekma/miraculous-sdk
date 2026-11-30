#!/usr/bin/env node
// Sleigh & Seek bot: one JSON message per line on stdin, one JSON reply per line on stdout.
// Debug output goes to stderr only (set SNS_DEBUG=1). Run: `node bot.ts` (Node >= 23.6, or 22.6+ with
// --experimental-strip-types). `node bot.ts --greedy` plays the simple baseline instead.

import * as readline from "node:readline";
import { ElfBrain } from "./src/elf.ts";
import { GoblinBrain } from "./src/goblin.ts";
import { GreedyBrain } from "./src/greedy.ts";
import type { Brain, Static } from "./src/protocol.ts";
import { writeStats } from "./src/util.ts";

const GREEDY = process.argv.includes("--greedy");
const NAME = GREEDY ? "greedy" : "sleigh-squeeze";

let stat: Static | null = null;
let brain: Brain | null = null;

function makeBrain(st: Static): Brain {
  if (GREEDY) return new GreedyBrain(st);
  return st.side === "elf" ? new ElfBrain(st) : new GoblinBrain(st);
}

function roundRobin(view: { gift_ids: number[]; n_elves: number }): Record<string, number[]> {
  const gids = [...view.gift_ids].sort((a, b) => a - b);
  const out: Record<string, number[]> = {};
  for (let i = 0; i < view.n_elves; i++) out[String(i)] = gids.filter((_, k) => k % view.n_elves === i);
  return out;
}

/** A legal reply that needs no strategy: used when the strategy throws. */
function fallback(m: any): unknown {
  switch (m.type) {
    case "init": return { type: "ready", name: NAME };
    case "loadout": return { type: "loadout", loadout: roundRobin(m.view) };
    case "slow_tiles": return { type: "slow_tiles", tiles: [] };
    case "goblin_setup": return { type: "goblin_setup", starts: m.view.default_starts, roadblocks: [] };
    case "elf_starts": return { type: "elf_starts", starts: m.view.default_starts };
    case "obs": return { type: "action", tick: m.obs.tick, moves: m.obs.my.map(() => null) };
    default: return null;
  }
}

function handle(m: any): unknown {
  switch (m.type) {
    case "init":
      stat = m.static as Static;
      brain = makeBrain(stat);
      return { type: "ready", name: NAME };
    case "loadout":
      return { type: "loadout", loadout: brain?.loadout ? brain.loadout(m.view) : roundRobin(m.view) };
    case "slow_tiles":
      return { type: "slow_tiles", tiles: brain?.slowTiles ? brain.slowTiles(m.view) : [] };
    case "goblin_setup":
      return { type: "goblin_setup", ...(brain?.goblinSetup ? brain.goblinSetup(m.view) : { starts: m.view.default_starts, roadblocks: [] }) };
    case "elf_starts":
      return { type: "elf_starts", starts: brain?.elfStarts ? brain.elfStarts(m.view) : m.view.default_starts };
    case "obs": {
      if (!brain) return fallback(m);
      const moves = brain.act(m.obs).map((x) => (typeof x === "number" && Number.isInteger(x) ? x : null));
      return { type: "action", tick: m.obs.tick, moves };
    }
    default:
      return null;
  }
}

const rl = readline.createInterface({ input: process.stdin });
let statsWritten = false;
function flushStats(result: unknown): void {
  if (statsWritten) return;
  statsWritten = true;
  writeStats({ name: NAME, side: stat?.side, n: stat?.n_nodes, ...(brain?.stats ? brain.stats() : {}), result });
}
// the local runner stops a bot right after game_over: still record its statistics (tools/bench.py)
if (process.env.SNS_STATS) process.on("SIGTERM", () => { flushStats(null); process.exit(0); });

rl.on("line", (raw: string) => {
  const line = raw.trim();
  if (!line) return;
  let m: any;
  try {
    m = JSON.parse(line);
  } catch {
    return;
  }
  let out: unknown;
  try {
    out = handle(m);
  } catch (err) {
    console.error(`error on ${m?.type}:`, (err as Error)?.stack ?? err);
    try { out = fallback(m); } catch { out = null; }
  }
  if (out !== null && out !== undefined) process.stdout.write(JSON.stringify(out) + "\n");
  if (m.type === "game_over") {
    flushStats(m.result);
    rl.close();
  }
});
