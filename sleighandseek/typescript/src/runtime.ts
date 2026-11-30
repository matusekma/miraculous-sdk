import * as readline from "node:readline";
import { chooseElfStarts, chooseGoblinSetup, chooseLoadout, chooseMoves, chooseSlowTiles } from "./generated/strategy.ts";
import { asRecord, numberArray, observation } from "./protocol.ts";

let staticState: Record<string, unknown> | null = null;

function write(message: Record<string, unknown>): void {
  process.stdout.write(JSON.stringify(message) + "\n");
}

function requiredStatic(): Record<string, unknown> {
  if (staticState === null) throw new Error("received message before init");
  return staticState;
}

function start(): void {
  const reader = readline.createInterface({ input: process.stdin });
  reader.on("line", (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const message = asRecord(JSON.parse(trimmed) as unknown);
      switch (message.type) {
        case "init":
          staticState = asRecord(message.static);
          write({ type: "ready", name: "typescript-static" });
          return;
        case "loadout": {
          const view = asRecord(message.view);
          write({ type: "loadout", loadout: chooseLoadout(numberArray(view.gift_ids), Number(view.n_elves)) });
          return;
        }
        case "slow_tiles":
          write({ type: "slow_tiles", tiles: chooseSlowTiles() });
          return;
        case "goblin_setup": {
          const view = asRecord(message.view);
          write({ type: "goblin_setup", ...chooseGoblinSetup(numberArray(view.default_starts)) });
          return;
        }
        case "elf_starts": {
          const view = asRecord(message.view);
          write({ type: "elf_starts", starts: chooseElfStarts(numberArray(view.default_starts)) });
          return;
        }
        case "obs": {
          const current = observation(message.obs);
          write({ type: "action", tick: current.tick, moves: chooseMoves(requiredStatic(), current) });
          return;
        }
        case "game_over":
          reader.close();
          return;
        default:
          return;
      }
    } catch (error) {
      process.stderr.write((error instanceof Error ? error.message : "invalid protocol message") + "\n");
      process.exitCode = 1;
      reader.close();
    }
  });
}

start();
