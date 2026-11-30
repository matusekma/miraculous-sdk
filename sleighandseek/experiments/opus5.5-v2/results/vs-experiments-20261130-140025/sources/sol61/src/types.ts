export interface Transit {
  frm: number;
  to: number;
  progress: number;
  weight: number;
}

export interface Position {
  idx: number;
  node: number | null;
  transit: Transit | null;
}

export interface Unit extends Position {
  legal_targets: number[];
}

export interface Goblin extends Position {
  destroy_timer: number;
  dwell: number;
}

export interface VisibleObservation {
  tick: number;
  my: Unit[];
  elves: Position[];
  goblins: Goblin[];
  roadblocks: [number, number][];
  slow_tiles?: number[];
}

export type Loadout = Record<string, number[]>;

export interface ElfObservation extends VisibleObservation {
  carrying: Loadout;
}

export interface StaticState {
  side: "elf" | "goblin";
  n_nodes: number;
  t_max: number;
  my_units: number[];
  graph: Record<string, Record<string, number>>;
  gift_dests?: Record<string, number>;
  slow_ticks?: number;
  goblin_max_dwell: number;
}

export interface ElfStartsView {
  n_elves: number;
  carrying: Loadout;
  goblin_starts: number[];
  roadblocks: [number, number][];
  slow_tiles?: number[];
}

export interface GoblinSetupView {
  n_goblins: number;
  n_roadblocks: number;
  slow_tiles?: number[];
}
