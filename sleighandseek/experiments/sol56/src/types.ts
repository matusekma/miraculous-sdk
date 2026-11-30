export interface Edge {
  to: number;
  weight: number;
}

export interface Transit {
  frm: number;
  to: number;
  progress: number;
  weight: number;
}

export interface UnitView {
  idx: number;
  node: number | null;
  transit: Transit | null;
  legal_targets?: number[];
  destroy_timer?: number;
  dwell?: number;
}

export interface GiftView {
  gid: number;
  status: "carried" | "delivered" | "destroying" | "destroyed";
  dest?: number;
  owner?: number;
}

export interface Observation {
  tick: number;
  my: UnitView[];
  elves: UnitView[];
  goblins: UnitView[];
  gifts: GiftView[];
  carrying?: Record<string, number[]>;
  roadblocks: number[][];
  slow_tiles: number[];
}

export interface StaticState {
  side: "elf" | "goblin";
  n_nodes: number;
  graph: Record<string, Record<string, number>>;
  gift_dests?: Record<string, number>;
  slow_ticks: number;
}

export function record(value: unknown): Record<string, any> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("expected an object");
  }
  return value as Record<string, any>;
}

export function integerArray(value: unknown): number[] {
  if (!Array.isArray(value) || value.some((item) => !Number.isInteger(item))) {
    throw new Error("expected an integer array");
  }
  return value as number[];
}
