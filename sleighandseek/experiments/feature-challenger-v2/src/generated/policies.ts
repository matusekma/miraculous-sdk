import type { Config } from "../policy.ts";
import { bisectedCargo } from "../draft.ts";
import { clearRoads } from "../draft.ts";
import { prefixRace } from "../draft.ts";
import { lossBudget } from "../movement.ts";
import { cumulativeCuts } from "../draft.ts";
import { gateSwarm } from "../movement.ts";

export const featureConfig = {
  "elf": {
    "loadout": {
      "policy": "bisected-cargo",
      "remoteness": 0.35
    },
    "slow_tiles": {
      "policy": "clear-roads"
    },
    "elf_starts": {
      "policy": "prefix-race",
      "depth": 3,
      "safety": 0.8,
      "burst": 1,
      "spacing": 8
    },
    "movement": {
      "policy": "loss-budget",
      "loss": 70,
      "risk": 18,
      "reaction": 5,
      "horizon": 24,
      "reversal": 2,
      "onward": 0.2,
      "persistence": 0.97,
      "escape": 14
    }
  },
  "goblin": {
    "goblin_setup": {
      "policy": "cumulative-cuts",
      "candidates": 100,
      "samples": 32,
      "traffic": 0.4,
      "repeat": 0.5
    },
    "movement": {
      "policy": "gate-swarm",
      "horizon": 30,
      "beam": 24,
      "crowd": 8,
      "lateness": 2,
      "early": 0.1,
      "travel": 0.3,
      "forward": 3,
      "visits": 0.1,
      "certainty": 16,
      "decay": 0.15,
      "containment_elves": 1
    }
  }
} as const satisfies Config;

export const policies = {
  elf: { loadout: bisectedCargo, slow_tiles: clearRoads, elf_starts: prefixRace, movement: lossBudget },
  goblin: { goblin_setup: cumulativeCuts, movement: gateSwarm }
};
