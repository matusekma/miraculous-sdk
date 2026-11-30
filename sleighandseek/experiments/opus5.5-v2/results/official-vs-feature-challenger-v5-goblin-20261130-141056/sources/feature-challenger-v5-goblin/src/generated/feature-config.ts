import type { StrategyConfig } from "../policy.ts";

export const featureConfig = {
  "elf": {
    "loadout": {
      "policy": "balanced-insertion",
      "balance": 0.55,
      "sacrifice": 0.35
    },
    "slow_tiles": {
      "policy": "concealed-clear"
    },
    "elf_starts": {
      "policy": "safe-burst",
      "safety": 0.7
    },
    "movement": {
      "policy": "all-goal",
      "threat": 9,
      "heavy": 8,
      "endgame": 100,
      "stalled": 14,
      "candidates": 4,
      "expansions": 1500,
      "loss": 30
    },
    "cruise": {
      "policy": "deliver",
      "risk": 6,
      "horizon": 20,
      "reversal": 1
    },
    "evade": {
      "policy": "preserve",
      "risk": 10,
      "horizon": 22,
      "reversal": 1.5
    },
    "sprint": {
      "policy": "cash-out",
      "risk": 4,
      "horizon": 12,
      "reversal": 0.5
    },
    "recover": {
      "policy": "break-loop",
      "risk": 6,
      "horizon": 14,
      "reversal": 8
    }
  },
  "goblin": {
    "goblin_setup": {
      "policy": "detour-cover",
      "shortlist": 70
    },
    "movement": {
      "policy": "public-empty-assignment",
      "exits": 4,
      "depth": 3,
      "endgame": 100,
      "loop": 3,
      "inertia": 1.2,
      "max_empty_elves": 2
    },
    "contain": {
      "policy": "spread",
      "late": 1,
      "early": 0.25,
      "crowd": 5
    },
    "intercept": {
      "policy": "cut-off",
      "late": 1.5,
      "early": 0.45,
      "crowd": 3
    },
    "sweep": {
      "policy": "follow-loop",
      "late": 0.8,
      "early": 0.6,
      "crowd": 4
    },
    "finish": {
      "policy": "close-in",
      "late": 0.9,
      "early": 0.4,
      "crowd": 2
    }
  }
} as const satisfies StrategyConfig;
