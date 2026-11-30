// Occupancy fields: when could a unit first occupy each node?
//
// Steps are counted from the current tick (0 = the step this tick's action plays). An Elf standing on
// node y at relative state S occupies y in steps S-1 (arriving) and S (leaving), so it is safe there iff
// no Goblin can occupy y in a step <= S, i.e. G(y) > S. See ../../PLAN.md section 2.

import { INF } from "./graph.ts";
import type { ElfObs, GoblinObs } from "./protocol.ts";

/** G_i(x) = x === src ? c0 : c + D[src * n + x]. */
export interface Field { src: number; c: number; c0: number; }

export interface GobInfo extends Field {
  idx: number;
  node: number;          // its node, or -1 while it walks a road
  deciding: boolean;     // on a node and not destroying: its move this tick is free
  catching: boolean;     // can catch this step (not destroying)
  frm: number;           // the road it walks (-1 on a node)
  to: number;
  remaining: number;     // ticks left on that road
  dwell: number;
}

export function gobInfo(g: GoblinObs): GobInfo {
  const k = g.destroy_timer | 0;
  if (g.transit) {
    const t = g.transit;
    const r = Math.max(1, t.weight - t.progress);
    const base = { idx: g.idx, node: -1, deciding: false, frm: t.frm, to: t.to, remaining: r, dwell: 0, src: t.to };
    // caught on a road: it walks to the end inert, then destroys there for k ticks
    if (k > 0) return { ...base, catching: false, c0: r + k, c: r + k - 1 };
    return { ...base, catching: true, c0: r - 1, c: r - 1 };
  }
  const p = g.node as number;
  const base = { idx: g.idx, node: p, frm: -1, to: -1, remaining: 0, dwell: g.dwell | 0, src: p };
  if (k > 0) return { ...base, deciding: false, catching: false, c0: k, c: k - 1 };
  return { ...base, deciding: true, catching: true, c0: 0, c: -1 };
}

export function fieldAt(f: Field, D: Uint16Array, n: number, x: number): number {
  return x === f.src ? f.c0 : f.c + D[f.src * n + x];
}

/** out[x] = min over fields of G_i(x). */
export function minField(fields: Field[], D: Uint16Array, n: number, out: Int32Array): void {
  out.fill(INF);
  for (const f of fields) {
    const base = f.src * n, c = f.c;
    const keep = out[f.src];
    for (let x = 0; x < n; x++) {
      const v = c + D[base + x];
      if (v < out[x]) out[x] = v;
    }
    out[f.src] = Math.min(keep, f.c0);
  }
}

/** Write one field's values into out (n entries). */
export function fillField(f: Field, D: Uint16Array, n: number, out: Int32Array, at = 0): void {
  const base = f.src * n, c = f.c;
  for (let x = 0; x < n; x++) out[at + x] = c + D[base + x];
  out[at + f.src] = f.c0;
}

/** An Elf's arrival field: E(x) = base + D[src * n + x] (state at which it can stand on x). */
export interface ElfField { idx: number; src: number; base: number; onNode: boolean; frm: number; }

export function elfField(e: ElfObs): ElfField {
  if (e.transit) {
    const t = e.transit;
    return { idx: e.idx, src: t.to, base: Math.max(1, t.weight - t.progress), onNode: false, frm: t.frm };
  }
  return { idx: e.idx, src: e.node as number, base: 0, onNode: true, frm: -1 };
}
