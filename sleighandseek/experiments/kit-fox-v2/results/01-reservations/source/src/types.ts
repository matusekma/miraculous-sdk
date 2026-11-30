export interface Transit { frm: number; to: number; progress: number; weight: number; }
export interface Position { idx: number; node: number | null; transit: Transit | null; }
export interface Unit extends Position { legal_targets: number[]; }
export interface Goblin extends Position { destroy_timer: number; dwell: number; }
export interface Gift { gid: number; status: string; dest?: number; owner?: number; }
export type Loadout = Record<string, number[]>;
export type Road = [number, number];
export interface Static {
  side: "elf" | "goblin";
  graph: Record<string, Record<string, number>>;
  n_nodes: number;
  my_units: number[];
  t_max: number;
  goblin_max_dwell: number;
  destroy_ticks: number;
  n_roadblocks: number;
  n_slow_tiles?: number;
  slow_ticks?: number;
  gift_dests?: Record<string, number>;
}
export interface Observation {
  tick: number;
  score: number;
  my: Unit[];
  elves: Position[];
  goblins: Goblin[];
  gifts: Gift[];
  carrying?: Loadout;
  roadblocks: Road[];
  slow_tiles?: number[];
}
export interface LoadoutView { gift_ids: number[]; n_elves: number; }
export interface SlowView { n_slow_tiles: number; slow_ticks: number; carrying: Loadout; }
export interface GoblinView {
  n_goblins: number;
  n_roadblocks: number;
  n_elves: number;
  default_starts: number[];
  slow_tiles?: number[];
}
export interface ElfView {
  n_elves: number;
  carrying: Loadout;
  goblin_starts: number[];
  roadblocks: Road[];
  default_starts: number[];
  slow_tiles?: number[];
}
export type Message =
  | { type: "init"; static: Static }
  | { type: "loadout"; view: LoadoutView }
  | { type: "slow_tiles"; view: SlowView }
  | { type: "goblin_setup"; view: GoblinView }
  | { type: "elf_starts"; view: ElfView }
  | { type: "obs"; obs: Observation }
  | { type: "game_over"; result: unknown };
