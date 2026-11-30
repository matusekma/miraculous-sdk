import * as readline from "node:readline";
import { Strategy } from "./strategy.ts";
import { integerArray, record, type Observation, type StaticState } from "./types.ts";

let strategy: Strategy | null = null;

function send(message: Record<string, unknown>): void {
  process.stdout.write(JSON.stringify(message) + "\n");
}

const reader = readline.createInterface({ input: process.stdin });
reader.on("line", (line: string) => {
  if (line.trim() === "") return;
  try {
    const message = record(JSON.parse(line));
    switch (message.type) {
      case "init": {
        const stat = record(message.static) as StaticState;
        strategy = new Strategy(stat);
        send({ type: "ready", name: "sol56-route-first" });
        break;
      }
      case "loadout": {
        const view = record(message.view);
        send({
          type: "loadout",
          loadout: requiredStrategy().chooseLoadout(integerArray(view.gift_ids), Number(view.n_elves)),
        });
        break;
      }
      case "slow_tiles":
        send({ type: "slow_tiles", tiles: requiredStrategy().chooseSlowTiles() });
        break;
      case "goblin_setup": {
        const view = record(message.view);
        send({
          type: "goblin_setup",
          ...requiredStrategy().chooseGoblinSetup(integerArray(view.default_starts), integerArray(view.slow_tiles ?? [])),
        });
        break;
      }
      case "elf_starts": {
        const view = record(message.view);
        send({ type: "elf_starts", starts: requiredStrategy().chooseElfStarts(view) });
        break;
      }
      case "obs": {
        const observation = record(message.obs) as Observation;
        send({
          type: "action",
          tick: Number(observation.tick),
          moves: requiredStrategy().chooseMoves(observation),
        });
        break;
      }
      case "game_over":
        reader.close();
        break;
    }
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.stack ?? error.message : String(error)) + "\n");
    process.exitCode = 1;
    reader.close();
  }
});

function requiredStrategy(): Strategy {
  if (strategy === null) throw new Error("received a message before init");
  return strategy;
}
