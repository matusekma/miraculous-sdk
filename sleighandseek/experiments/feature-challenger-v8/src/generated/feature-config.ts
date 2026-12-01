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
      "policy": "adaptive-start",
      "safety": 0.7,
      "territory": 8,
      "team_min": 2,
      "team_max": 2,
      "territory_gain": 150,
      "territory_cost": 40
    },
    "movement": {
      "policy": "mode-routing",
      "candidates": 4,
      "expansions": 1500,
      "loss": 30
    },
    "mode_selector": [
      {
        "mode": "decoy",
        "algorithm": "decoy-separation",
        "priority": 10,
        "conditions": [
          {
            "metric": "cargo",
            "comparison": "=",
            "value": 0
          }
        ],
        "fallback": false
      },
      {
        "mode": "sprint",
        "algorithm": "catch-budget",
        "priority": 20,
        "conditions": [
          {
            "metric": "remaining",
            "comparison": "<=",
            "value": 100
          }
        ],
        "fallback": false
      },
      {
        "mode": "sprint",
        "algorithm": "catch-budget",
        "priority": 21,
        "conditions": [
          {
            "metric": "goal_time_ratio",
            "comparison": "<=",
            "value": 1.8
          }
        ],
        "fallback": false
      },
      {
        "mode": "recover",
        "algorithm": "catch-budget",
        "priority": 30,
        "conditions": [
          {
            "metric": "stalled",
            "comparison": ">=",
            "value": 14
          }
        ],
        "fallback": false
      },
      {
        "mode": "evade",
        "algorithm": "catch-budget",
        "priority": 40,
        "conditions": [
          {
            "metric": "threat_margin",
            "comparison": "<=",
            "value": 9
          }
        ],
        "fallback": false
      },
      {
        "mode": "evade",
        "algorithm": "catch-budget",
        "priority": 50,
        "conditions": [
          {
            "metric": "detour",
            "comparison": ">=",
            "value": 1.4
          },
          {
            "metric": "danger",
            "comparison": "<=",
            "value": 18
          }
        ],
        "fallback": false
      },
      {
        "mode": "cruise",
        "algorithm": "catch-budget",
        "priority": 100,
        "conditions": [],
        "fallback": true
      }
    ],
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
      "trap": 1
    }
  },
  "goblin": {
    "goblin_setup": {
      "policy": "detour-cover",
      "shortlist": 70
    },
    "movement": {
      "policy": "mode-routing",
      "exits": 4,
      "depth": 3,
      "inertia": 1.2,
      "max_empty_elves": 4
    },
    "mode_selector": [
      {
        "mode": "finish",
        "algorithm": "territory-assignment",
        "priority": 10,
        "conditions": [
          {
            "metric": "remaining",
            "comparison": "<=",
            "value": 100
          }
        ],
        "fallback": false
      },
      {
        "mode": "sweep",
        "algorithm": "territory-assignment",
        "priority": 20,
        "conditions": [
          {
            "metric": "repetitions",
            "comparison": ">=",
            "value": 3
          }
        ],
        "fallback": false
      },
      {
        "mode": "intercept",
        "algorithm": "territory-assignment",
        "priority": 30,
        "conditions": [
          {
            "metric": "elapsed",
            "comparison": ">=",
            "value": 26
          },
          {
            "metric": "commitment",
            "comparison": ">=",
            "value": 2
          }
        ],
        "fallback": false
      },
      {
        "mode": "intercept",
        "algorithm": "territory-assignment",
        "priority": 40,
        "conditions": [
          {
            "metric": "elapsed",
            "comparison": ">=",
            "value": 26
          },
          {
            "metric": "shortcut",
            "comparison": ">=",
            "value": 3
          }
        ],
        "fallback": false
      },
      {
        "mode": "contain",
        "algorithm": "territory-assignment",
        "priority": 100,
        "conditions": [],
        "fallback": true
      }
    ],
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
      "solo_ahead": 2.5,
      "ahead": 8,
      "ahead_span": 3,
      "proximity": 20,
      "catch": 10000,
      "approach": 0.02
    }
  }
} as const satisfies StrategyConfig;
