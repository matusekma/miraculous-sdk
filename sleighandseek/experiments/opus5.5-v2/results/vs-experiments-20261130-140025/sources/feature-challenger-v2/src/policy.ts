export interface Config {
  elf: {
    loadout: { policy: "bisected-cargo"; remoteness: number };
    slow_tiles: { policy: "clear-roads" };
    elf_starts: { policy: "prefix-race"; depth: number; safety: number; burst: number; spacing: number };
    movement: { policy: "loss-budget"; loss: number; risk: number; reaction: number; horizon: number; reversal: number;
      onward: number; persistence: number; escape: number };
  };
  goblin: {
    goblin_setup: { policy: "cumulative-cuts"; candidates: number; samples: number; traffic: number; repeat: number };
    movement: { policy: "gate-swarm"; horizon: number; beam: number; crowd: number; lateness: number;
      early: number; travel: number; forward: number; visits: number; certainty: number; decay: number; containment_elves: number };
  };
}
