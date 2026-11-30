#!/usr/bin/env node
import * as readline from "node:readline";
import { Graph } from "./src/graph.ts";
import { ElfStrategy } from "./src/elf.ts";
import { GoblinStrategy } from "./src/goblin.ts";
import type { ElfObservation, StaticState, VisibleObservation } from "./src/types.ts";

let state: StaticState;
let graph: Graph;
let goblinGraph: Graph;
let elf: ElfStrategy | undefined;
let goblin: GoblinStrategy | undefined;
const reader = readline.createInterface({ input: process.stdin });

function write(message: unknown): void {
  process.stdout.write(JSON.stringify(message) + "\n");
}

function visible(raw: VisibleObservation): VisibleObservation {
  return { tick: raw.tick, my: raw.my, elves: raw.elves.map(unit => ({ idx: unit.idx, node: unit.node, transit: unit.transit })),
    goblins: raw.goblins, roadblocks: raw.roadblocks, slow_tiles: raw.slow_tiles };
}

reader.on("line", (line: string) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
    switch (message.type) {
      case "init":
        state = message.static;
        graph = new Graph(state.graph, state.n_nodes);
        graph.configure([], state.slow_ticks ?? 1);
        graph.warm();
        if (state.side === "elf") {
          goblinGraph = new Graph(state.graph, state.n_nodes);
          elf = new ElfStrategy(graph, goblinGraph, state.gift_dests!, state.t_max);
        } else {
          goblin = new GoblinStrategy(graph, state.goblin_max_dwell);
        }
        write({ type: "ready", name: "sol61-risk-intercept" });
        break;
      case "loadout":
        write({ type: "loadout", loadout: elf!.loadout(message.view.gift_ids, message.view.n_elves) });
        break;
      case "slow_tiles":
        write({ type: "slow_tiles", tiles: [] });
        break;
      case "elf_starts":
        graph.configure(message.view.slow_tiles ?? [], state.slow_ticks ?? 1, message.view.roadblocks ?? []);
        goblinGraph.configure(message.view.slow_tiles ?? [], state.slow_ticks ?? 1);
        graph.warm();
        write({ type: "elf_starts", starts: elf!.starts(message.view) });
        break;
      case "goblin_setup":
        graph.configure(message.view.slow_tiles ?? [], state.slow_ticks ?? 1);
        graph.warm();
        write({ type: "goblin_setup", ...goblin!.setup(message.view) });
        break;
      case "obs": {
        const obs = message.obs as ElfObservation;
        graph.configure(obs.slow_tiles ?? [], state.slow_ticks ?? 1, state.side === "elf" ? obs.roadblocks : []);
        let moves: (number | null)[];
        if (state.side === "elf") {
          goblinGraph.configure(obs.slow_tiles ?? [], state.slow_ticks ?? 1);
          moves = elf!.moves(obs);
        } else moves = goblin!.moves(visible(obs));
        moves = obs.my.map((unit, index) => moves[index] !== null && unit.legal_targets.includes(moves[index]!) ? moves[index] : null);
        write({ type: "action", tick: obs.tick, moves });
        break;
      }
      case "game_over":
        reader.close();
        break;
    }
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.stack : String(error)) + "\n");
    if (message?.type === "obs" && Number.isInteger(message.obs?.tick) && Array.isArray(message.obs.my)) {
      write({ type: "action", tick: message.obs.tick, moves: message.obs.my.map(() => null) });
    } else {
      process.exitCode = 1;
      reader.close();
    }
  }
});
