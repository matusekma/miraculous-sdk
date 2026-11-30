#!/usr/bin/env node
// Sleigh & Seek — TypeScript starter bot.
//
// Same language-neutral contract as the Python kit (see protocol/SPEC.md): read ONE JSON message
// per line from stdin, write ONE JSON reply per line to stdout. Debug goes to stderr ONLY — any
// non-protocol text on stdout corrupts the stream.
//
// Run: `node bot.ts` (Node >= 23 strips the type annotations natively; this file uses
// erasable-only TS — type annotations + interfaces, no enums/namespaces).
//
// This template plays a simple legal move; replace `chooseMoves` with your strategy.

import * as readline from "node:readline";

interface Transit { frm: number; to: number; progress: number; weight: number; }
interface Unit { idx: number; node: number | null; transit: Transit | null; legal_targets: number[]; }

function log(...a: unknown[]): void { console.error(...a); }      // debug goes to stderr, never stdout

// One move per unit (a target node id, or null to stay), in unit order. obs.my[i].legal_targets
// already lists the nodes unit i may move to this tick (empty while mid-edge). Elf bots also get
// obs.carrying + stat.gift_dests; Goblin bots get every unit's position but NOT gift destinations.
function chooseMoves(stat: any, obs: any): (number | null)[] {
  return (obs.my as Unit[]).map((u) => (u.legal_targets.length ? u.legal_targets[0] : null));   // naive: the first open node
}

let stat: any = null;
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line: string) => {
  line = line.trim();
  if (!line) return;
  const m = JSON.parse(line);
  let out: any;
  switch (m.type) {
    case "init":
      stat = m.static;
      out = { type: "ready", name: "ts-starter" };
      break;
    // --- the draft pre-game: loadout -> slow_tiles -> goblin_setup -> elf_starts (see SPEC.md) ---
    case "loadout": {
      // Elf: {elf_idx: [gid, ...]}; list order = carry order (index 0 is lost first on a catch).
      const gids = (m.view.gift_ids as number[]).slice().sort((a, b) => a - b);
      const n = m.view.n_elves;
      const loadout: Record<string, number[]> = {};
      for (let i = 0; i < n; i++) loadout[String(i)] = gids.filter((_, k) => k % n === i);
      out = { type: "loadout", loadout };
      break;
    }
    case "goblin_setup":
      // Goblin: a start node per goblin + roadblocks (the graph must stay connected); this places none.
      out = { type: "goblin_setup", starts: m.view.default_starts, roadblocks: [] };
      break;
    case "elf_starts":
      // Elf: a start node per elf; view has goblin_starts, roadblocks, your carrying lists.
      out = { type: "elf_starts", starts: m.view.default_starts };
      break;
    case "slow_tiles":
      // Elf, draft step 2 (every map has slow tiles): nodes whose roads become slow; this places none.
      out = { type: "slow_tiles", tiles: [] };
      break;
    case "obs":
      // echo the tick: if you ever answer late, that reply is then never taken for the next tick
      out = { type: "action", tick: m.obs.tick, moves: chooseMoves(stat, m.obs) };
      break;
    case "game_over":
      rl.close();
      return;
    default:
      return;
  }
  process.stdout.write(JSON.stringify(out) + "\n");
});
