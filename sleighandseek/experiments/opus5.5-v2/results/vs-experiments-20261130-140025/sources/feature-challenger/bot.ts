#!/usr/bin/env node
import { createInterface } from "node:readline";
import { Strategy } from "./src/strategy.ts";
import type { Message } from "./src/types.ts";

let strategy: Strategy;
const reader = createInterface({ input: process.stdin });
let finished = false;
reader.on("line", (line: string) => {
  if (finished || !line.trim()) return;
  let message: Message | undefined;
  try {
    message = JSON.parse(line) as Message;
    let response: unknown;
    switch (message.type) {
      case "init":
        strategy = new Strategy(message.static);
        response = { type: "ready", name: "Feature challenger: secret routes / timed intercepts" };
        break;
      case "loadout": response = { type: "loadout", loadout: strategy.loadout(message.view) }; break;
      case "slow_tiles": response = { type: "slow_tiles", tiles: strategy.slowTiles(message.view) }; break;
      case "goblin_setup": response = { type: "goblin_setup", ...strategy.goblinSetup(message.view) }; break;
      case "elf_starts": response = { type: "elf_starts", starts: strategy.elfStarts(message.view) }; break;
      case "obs": response = { type: "action", tick: message.obs.tick, moves: strategy.moves(message.obs) }; break;
      case "game_over":
        finished = true;
        reader.close();
        process.stdin.pause();
        return;
      default: return;
    }
    process.stdout.write(JSON.stringify(response) + "\n");
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.stack : String(error)) + "\n");
    if (message?.type === "obs" && Number.isInteger(message.obs.tick)) {
      process.stdout.write(JSON.stringify({ type: "action", tick: message.obs.tick,
        moves: message.obs.my.map(unit => unit.node === null ? null : unit.legal_targets[0] ?? null) }) + "\n");
    }
  }
});
