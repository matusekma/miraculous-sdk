import type { StrategyConfig } from "../policy.ts";

export const featureConfig = {
  "elf": {
    "loadout": {
      "policy": "balanced-insertion",
      "balance": 0.55,
      "sacrifice": 0.35
    },
    "decoy": {
      "policy": "adaptive-empty-cargo",
      "min_elves": 4,
      "max_fraction": 0.25,
      "cargo_floor": 8,
      "branching": 3.2,
      "branching_cap": 4.5,
      "spread": 0,
      "pressure": 12,
      "late": 0.18
    },
    "slow_tiles": {
      "policy": "concealed-clear"
    },
    "elf_starts": {
      "policy": "safe-burst",
      "safety": 0.7,
      "territory": 8
    },
    "movement": {
      "policy": "catch-budget",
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
    },
    "routing": {
      "policy": "finite-loss-breakthrough",
      "catch": 6,
      "horizon": 8,
      "slack": 2,
      "escape": 12,
      "trap": 1,
      "projection": 0.01
    }
  },
  "goblin": {
    "goblin_setup": {
      "policy": "detour-cover",
      "shortlist": 70
    },
    "movement": {
      "policy": "territory-assignment",
      "exits": 4,
      "depth": 3,
      "endgame": 100,
      "loop": 3,
      "inertia": 1.2,
      "max_empty_elves": 4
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
    },
    "inference": {
      "policy": "node-and-crossing-evidence"
    },
    "territory": {
      "policy": "weighted-cut",
      "passes": 2,
      "ahead": 3,
      "proximity": 20,
      "catch": 10000,
      "approach": 0.02
    }
  }
} as const satisfies StrategyConfig;
