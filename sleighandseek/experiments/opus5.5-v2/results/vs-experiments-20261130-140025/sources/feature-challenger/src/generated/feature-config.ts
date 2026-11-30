import type { StrategyConfig } from "../policy.ts";

export const featureConfig = {
  "elf": {
    "loadout": {
      "policy": "clustered-routes"
    },
    "slow_tiles": {
      "policy": "secret-clear"
    },
    "elf_starts": {
      "policy": "burst-safe",
      "safety": 0.65
    },
    "movement": {
      "policy": "temporal-evasion",
      "risk": 18,
      "horizon": 24,
      "reversal": 2
    }
  },
  "goblin": {
    "goblin_setup": {
      "policy": "shortcut-control"
    },
    "movement": {
      "policy": "timed-interception",
      "exits": 4,
      "crowd": 8
    }
  }
} as const satisfies StrategyConfig;
