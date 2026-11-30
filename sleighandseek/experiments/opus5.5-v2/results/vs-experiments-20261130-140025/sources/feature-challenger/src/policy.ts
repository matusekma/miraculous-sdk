export interface StrategyConfig {
  elf: {
    loadout: { policy: "clustered-routes" | "round-robin" };
    slow_tiles: { policy: "secret-clear" | "protected-spine" };
    elf_starts: { policy: "burst-safe" | "distance-safe"; safety: number };
    movement: { policy: "temporal-evasion" | "local-evasion"; risk: number; horizon: number; reversal: number };
  };
  goblin: {
    goblin_setup: { policy: "shortcut-control" | "traffic-control" };
    movement: { policy: "timed-interception" | "centrality-pursuit"; exits: number; crowd: number };
  };
}
