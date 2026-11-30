// Wire types of the Sleigh & Seek protocol (see ../../docs/protocol.md).

export interface Transit { frm: number; to: number; progress: number; weight: number; }

export interface UnitObs { idx: number; node: number | null; transit: Transit | null; }
export interface ElfObs extends UnitObs { carry_count?: number; }
export interface GoblinObs extends UnitObs { destroy_timer: number; dwell: number; }
export interface MyUnit extends UnitObs { legal_targets: number[]; }

export type GiftStatus = "carried" | "delivered" | "destroying" | "destroyed";
export interface GiftObs { gid: number; status: GiftStatus; dest?: number; owner?: number; }

export type Loadout = Record<string, number[]>;

export interface Obs {
  tick: number;
  score: number;
  roadblocks: number[][];
  elves: ElfObs[];
  goblins: GoblinObs[];
  gifts: GiftObs[];
  my: MyUnit[];
  carrying?: Loadout;
  slow_tiles?: number[];
}

export interface Static {
  side: "elf" | "goblin";
  t_max: number;
  n_nodes: number;
  destroy_ticks: number;
  goblin_max_dwell: number;
  n_roadblocks: number;
  graph: Record<string, Record<string, number>>;
  my_units: number[];
  gift_dests?: Record<string, number>;
  n_slow_tiles?: number;
  slow_ticks?: number;
  slow_tiles_when?: string;
}

export interface LoadoutView { gift_ids: number[]; n_elves: number; }
export interface SlowTilesView { n_slow_tiles: number; slow_ticks: number; n_elves: number; n_goblins: number; carrying: Loadout; }
export interface GoblinSetupView {
  n_goblins: number; n_roadblocks: number; n_elves: number; n_gifts: number;
  default_starts: number[]; slow_tiles?: number[];
}
export interface ElfStartsView {
  goblin_starts: number[]; roadblocks: number[][]; carrying: Loadout; n_elves: number;
  default_starts: number[]; slow_tiles?: number[];
}
export interface GoblinSetup { starts: number[]; roadblocks: number[][]; }

export type Moves = (number | null)[];

/** One side's decision-maker for a half. Draft hooks only exist on the side that gets them. */
export interface Brain {
  loadout?(view: LoadoutView): Loadout;
  slowTiles?(view: SlowTilesView): number[];
  goblinSetup?(view: GoblinSetupView): GoblinSetup;
  elfStarts?(view: ElfStartsView): number[];
  act(obs: Obs): Moves;
  stats?(): Record<string, unknown>;
}
