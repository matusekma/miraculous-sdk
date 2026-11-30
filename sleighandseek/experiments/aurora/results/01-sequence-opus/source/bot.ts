#!/usr/bin/env node
// JSONL only on stdout. No dependencies, identity tests, filesystem or random inputs.
import {createInterface} from "node:readline";
import {ElfBrain} from "./src/elf.ts";
import {GoblinBrain} from "./src/goblin.ts";
import type {Brain} from "./src/protocol.ts";
let brain: Brain;
const input = createInterface({input:process.stdin});
input.on("line", line => {
  const m = JSON.parse(line);
  let reply: unknown;
  switch(m.type) {
    case "init": brain = m.static.side === "elf" ? new ElfBrain(m.static) : new GoblinBrain(m.static); reply={type:"ready",name:"aurora"}; break;
    case "loadout": reply={type:m.type,loadout:brain.loadout!(m.view)}; break;
    case "slow_tiles": reply={type:m.type,tiles:brain.slowTiles!(m.view)}; break;
    case "goblin_setup": reply={type:m.type,...brain.goblinSetup!(m.view)}; break;
    case "elf_starts": reply={type:m.type,starts:brain.elfStarts!(m.view)}; break;
    case "obs": reply={type:"action",tick:m.obs.tick,moves:brain.act(m.obs)}; break;
    case "game_over": input.close(); return;
    default: return;
  }
  process.stdout.write(JSON.stringify(reply)+"\n");
});
