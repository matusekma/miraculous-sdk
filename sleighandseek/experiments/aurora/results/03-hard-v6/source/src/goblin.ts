// The Goblins: spread out, block the Elves' busiest roads, then squeeze every Elf's safe region.

import { elfField, fieldAt, fillField, gobInfo, type ElfField, type Field, type GobInfo } from "./fields.ts";
import { Graph, INF } from "./graph.ts";
import type { Brain, GoblinSetup, GoblinSetupView, Moves, Obs, Static } from "./protocol.ts";
import { num, str, OPTIONS } from "./params.ts";
import { territoryValue } from "./planning.ts";
import { log, now } from "./util.ts";

const CATCH_BONUS = num("g.catch", 1e5);    // a sure catch this step outweighs any region
const CROSS = num("g.cross", 1);            // 1: also a sure catch: walking down the road an Elf walks toward us
const APPROACH_W = num("g.approach", 1e-3); // tie-break: get closer to the assigned Elf
const PASSES = num("g.passes", 2);          // rounds of sequential best response
const ROADBLOCKS = str("g.rb", "betweenness");  // betweenness | detour (traffic x forced detour) | none
const RB_SOURCES = num("g.rbsrc", 64);      // sampled sources for the roadblocks' edge betweenness
const RB_BATCH = num("g.rbbatch", 1);       // roadblocks picked per betweenness computation
const RB_SHORT = num("g.rbshort", 60);      // detour mode: candidates (by traffic) whose detour is measured
const RB_CAP = num("g.rbcap", 60);          // detour mode: a detour counts at most this many ticks
const STARTS = str("g.starts", "lloyd");        // lloyd | far | default
const NEAR_TAU = num("g.tau", 0);           // > 0: a region node E ticks from its Elf weighs tau / (tau + E)
const LEAD_CAP = num("g.lead", 1);          // a region node counts min(Elf's lead in ticks, this)
const AHEAD_W = num("g.ahead", 4);         // region nodes ahead of an Elf's heading weigh this much
const TIE_BREAK = str("g.tb", "adv");       // elf: approach the assigned Elf | adv: head for the part of its
                                            //   region where this Goblin is furthest ahead of the others

interface Cand { to: number | null; f: Field; }

export class GoblinBrain implements Brain {
  readonly st: Static;
  readonly n: number;
  readonly g: Graph;
  private De: Uint16Array | null = null;
  private Dg: Uint16Array | null = null;
  private readonly maxDwell: number;
  private readonly empty = new Set<number>();
  private prevTimer: Map<number, number> | null = null;
  private readonly lastNode = new Map<number, number>();   // each Elf's previous node
  private ahead = new Uint8Array(0);                       // per Elf: node is ahead of its heading
  private rows = new Int32Array(0);
  private listX = new Int32Array(0);
  private listE = new Int32Array(0);
  private readonly Gx: Int32Array;
  private maxMs = 0;
  private sumMs = 0;
  private ticks = 0;
  private setupMs = 0;

  constructor(st: Static) {
    this.st = st;
    this.n = st.n_nodes;
    this.g = new Graph(st.graph, this.n);
    this.maxDwell = st.goblin_max_dwell > 0 ? st.goblin_max_dwell : 1 << 30;
    this.Gx = new Int32Array(this.n);
  }

  private ensure(slow: number[], blocks: number[][]): void {
    const g = this.g;
    const s0 = g.slowKey, b0 = g.blockKey;
    g.setSlowTiles(slow, this.st.slow_ticks ?? 1);
    g.setRoadblocks(blocks);
    const slowChanged = g.slowKey !== s0 || this.Dg === null;
    const blockChanged = g.blockKey !== b0 || this.De === null;
    if (slowChanged) this.Dg = g.apsp(false);
    if (slowChanged || blockChanged) this.De = g.blockKey === "" ? this.Dg : g.apsp(true);
  }

  // ------------------------------------------------------------------ draft

  goblinSetup(view: GoblinSetupView): GoblinSetup {
    const t0 = now();
    this.g.setSlowTiles(view.slow_tiles ?? [], this.st.slow_ticks ?? 1);
    this.Dg = this.g.apsp(false);
    // the step has 5 s on a possibly slower CPU: keep the optional searches well inside it
    const starts = STARTS === "default" ? view.default_starts
      : spreadStarts(this.g, this.Dg, view.n_goblins, STARTS === "far" ? 0 : t0 + 900);
    const roadblocks = ROADBLOCKS === "none" ? [] : chooseRoadblocks(this.g, view.n_roadblocks, t0 + 2200);
    this.g.setRoadblocks(roadblocks);
    this.De = this.g.blockKey === "" ? this.Dg : this.g.apsp(true);
    this.setupMs = now() - t0;
    log(`goblin setup in ${this.setupMs.toFixed(0)} ms: starts ${starts.join(",")}, ${roadblocks.length} roadblocks`);
    return { starts, roadblocks };
  }

  // ------------------------------------------------------------------ ticks

  act(obs: Obs): Moves {
    const t0 = now();
    this.ensure(obs.slow_tiles ?? [], obs.roadblocks ?? []);
    const n = this.n, g = this.g, Dg = this.Dg!;
    this.inferEmpty(obs);
    const gobs = obs.goblins.map(gobInfo);
    const K = gobs.length;
    const elves = obs.elves.map(elfField);
    let wts = elves.map((e) => (this.empty.has(e.idx) ? 0 : 1));
    if (wts.every((w) => w === 0)) wts = wts.map(() => 1);
    const active = elves.map((_, j) => j).filter((j) => wts[j] > 0);

    if (this.rows.length < K * n) this.rows = new Int32Array(K * n);
    if (this.listX.length < elves.length * n) {
      this.listX = new Int32Array(elves.length * n);
      this.listE = new Int32Array(elves.length * n);
    }
    const rows = this.rows;
    const cands: Cand[][] = [];
    for (let i = 0; i < K; i++) {
      const gb = gobs[i];
      const list: Cand[] = [];
      if (gb.deciding) {
        const p = gb.node;
        if (gb.dwell < this.maxDwell) list.push({ to: null, f: { src: p, c: 0, c0: 0 } });
        for (let s = g.off[p]; s < g.off[p + 1]; s++) {
          const w = g.w[s];
          list.push({ to: g.adj[s], f: { src: g.adj[s], c: w - 1, c0: w - 1 } });
        }
      }
      cands.push(list);
      fillField(gb, Dg, n, rows, i * n);   // a deciding Goblin starts as its envelope (every move open)
    }

    if (AHEAD_W !== 1) this.heading(obs, elves);
    const target = this.assign(gobs, elves, active);
    const distTo = (i: number): number => {
      let d = INF;
      for (const j of active) d = Math.min(d, Dg[gobs[i].node * n + elves[j].src] + elves[j].base);
      return d;
    };
    const order = gobs.map((_, i) => i).filter((i) => gobs[i].deciding && cands[i].length > 0);
    const dist = new Map(order.map((i) => [i, distTo(i)]));
    order.sort((a, b) => dist.get(a)! - dist.get(b)! || a - b);

    const pick = new Map<number, number | null>();
    for (let pass = 0; pass < PASSES; pass++) {
      for (const i of order) {
        const c = this.best(i, gobs[i].node, cands[i], K, elves, wts, active, target[i]);
        pick.set(gobs[i].idx, cands[i][c].to);
        fillField(cands[i][c].f, Dg, n, rows, i * n);
      }
    }
    const moves: Moves = obs.my.map((u) => pick.get(u.idx) ?? null);
    const ms = now() - t0;
    this.ticks++; this.sumMs += ms;
    if (ms > this.maxMs) this.maxMs = ms;
    return moves;
  }

  /** The candidate of goblin i that leaves the Elves the smallest regions. */
  private best(i: number, p: number, cands: Cand[], K: number, elves: ElfField[], wts: number[], active: number[], target: number): number {
    const n = this.n, Dg = this.Dg!, De = this.De!, Gx = this.Gx, rows = this.rows;
    const LX = this.listX, LE = this.listE;
    Gx.fill(INF);
    for (let j = 0; j < K; j++) {
      if (j === i) continue;
      const b = j * n;
      for (let x = 0; x < n; x++) { const v = rows[b + x]; if (v < Gx[x]) Gx[x] = v; }
    }
    const len = new Int32Array(elves.length);
    for (const j of active) {
      const ef = elves[j], b = ef.src * n, o = j * n, base = ef.base;
      let L = 0;
      for (let x = 0; x < n; x++) {
        const e = base + De[b + x];
        if (e < Gx[x] + (OPTIONS.softTerritory ? 4 : 0)) { LX[o + L] = x; LE[o + L] = e; L++; }
      }
      len[j] = L;
    }
    let aim = target >= 0 ? elves[target].src : -1;
    if (TIE_BREAK === "adv" && target >= 0 && len[target] > 0) {
      const o = target * n, L = len[target], pb = p * n;
      let bestAdv = -INF, bestE = INF;
      for (let t = 0; t < L; t++) {
        const x = LX[o + t], e = LE[o + t];
        const adv = Gx[x] - (x === p ? 0 : Dg[pb + x] - 1);
        if (adv > bestAdv || (adv === bestAdv && e < bestE)) { bestAdv = adv; bestE = e; aim = x; }
      }
    }
    let bestC = 0, bestCost = Infinity;
    for (let c = 0; c < cands.length; c++) {
      const f = cands[c].f, fb = f.src * n, fc = f.c, fsrc = f.src, fc0 = f.c0;
      let cost = 0;
      for (const j of active) {
        const o = j * n, L = len[j];
        let cnt = 0;
        if (OPTIONS.softTerritory) {
          for (let t = 0; t < L; t++) {
            const x = LX[o + t], eta = LE[o + t];
            const F = x === fsrc ? fc0 : fc + Dg[fb + x];
            cnt += territoryValue(Math.min(F, Gx[x]) - eta, eta) * (this.ahead[o + x] ? AHEAD_W : 1);
          }
        } else if (NEAR_TAU > 0) {
          for (let t = 0; t < L; t++) {
            const x = LX[o + t];
            const F = x === fsrc ? fc0 : fc + Dg[fb + x];
            if (LE[o + t] < F) cnt += NEAR_TAU / (NEAR_TAU + LE[o + t]);
          }
        } else if (LEAD_CAP > 1) {
          for (let t = 0; t < L; t++) {
            const x = LX[o + t];
            const F = x === fsrc ? fc0 : fc + Dg[fb + x];
            const lead = Math.min(F, Gx[x]) - LE[o + t];
            if (lead > 0) cnt += Math.min(lead, LEAD_CAP);
          }
        } else if (AHEAD_W !== 1) {
          const ah = this.ahead;
          for (let t = 0; t < L; t++) {
            const x = LX[o + t];
            const F = x === fsrc ? fc0 : fc + Dg[fb + x];
            if (LE[o + t] < F) cnt += ah[o + x] ? AHEAD_W : 1;
          }
        } else {
          for (let t = 0; t < L; t++) {
            const x = LX[o + t];
            const F = x === fsrc ? fc0 : fc + Dg[fb + x];
            if (LE[o + t] < F) cnt++;
          }
        }
        cost += wts[j] * cnt;
        const ef = elves[j];
        // a 1-tick step onto the node an Elf stands on (or arrives at now) is a sure catch
        if (cands[c].to !== null && fc === 0 && ef.src === fsrc && (ef.onNode || ef.base === 1)) cost -= CATCH_BONUS * wts[j];
        // so is entering the road an Elf is walking toward this Goblin's node: they must cross on it
        else if (CROSS && cands[c].to !== null && !ef.onNode && ef.src === p && ef.frm === cands[c].to) cost -= CATCH_BONUS * wts[j];
      }
      if (aim >= 0) cost += APPROACH_W * fieldAt(f, Dg, n, aim);
      if (cost < bestCost) { bestCost = cost; bestC = c; }
    }
    return bestC;
  }

  /** Mark the nodes ahead of each Elf: those its last move (or the road it walks) heads toward. */
  private heading(obs: Obs, elves: ElfField[]): void {
    const n = this.n, De = this.De!;
    if (this.ahead.length < elves.length * n) this.ahead = new Uint8Array(elves.length * n);
    this.ahead.fill(0);
    for (let j = 0; j < elves.length; j++) {
      const e = obs.elves[j];
      let from = -1, to = -1;
      if (e.transit) { from = e.transit.frm; to = e.transit.to; }
      else if (e.node !== null) {
        const last = this.lastNode.get(e.idx);
        if (last !== undefined && last !== e.node) { from = last; to = e.node; }
        this.lastNode.set(e.idx, e.node);
      }
      if (from < 0) continue;
      const fb = from * n, tb = to * n, ft = De[fb + to], o = j * n;
      for (let x = 0; x < n; x++) if (De[fb + x] === ft + De[tb + x]) this.ahead[o + x] = 1;
    }
  }

  /** Balanced Goblin -> Elf assignment, nearest pairs first. */
  private assign(gobs: GobInfo[], elves: ElfField[], active: number[]): Int32Array {
    const K = gobs.length, n = this.n, Dg = this.Dg!;
    const out = new Int32Array(K).fill(-1);
    const dec = gobs.map((_, i) => i).filter((i) => gobs[i].deciding);
    if (active.length === 0 || dec.length === 0) return out;
    const quota = Math.ceil(dec.length / active.length);
    const pairs: number[][] = [];
    for (const i of dec) for (const j of active) pairs.push([Dg[gobs[i].node * n + elves[j].src] + elves[j].base, i, j]);
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const cnt = new Int32Array(elves.length);
    for (const [, i, j] of pairs) {
      if (out[i] >= 0 || cnt[j] >= quota) continue;
      out[i] = j;
      cnt[j]++;
    }
    return out;
  }

  /** An active Goblin sharing a node with an Elf without starting to destroy a gift: that Elf is empty. */
  private inferEmpty(obs: Obs): void {
    const timers = new Map<number, number>();
    for (const gb of obs.goblins) timers.set(gb.idx, gb.destroy_timer);
    if (this.prevTimer) {
      for (const gb of obs.goblins) {
        if (gb.node === null || gb.destroy_timer !== 0 || this.prevTimer.get(gb.idx) !== 0) continue;
        for (const e of obs.elves) {
          if (e.node !== null && e.node === gb.node && !this.empty.has(e.idx)) {
            this.empty.add(e.idx);
            log(`goblin: elf ${e.idx} is empty (tick ${obs.tick})`);
          }
        }
      }
    }
    this.prevTimer = timers;
  }

  stats(): Record<string, unknown> {
    return {
      side: "goblin", setupMs: +this.setupMs.toFixed(0),
      maxMs: +this.maxMs.toFixed(1), avgMs: +(this.sumMs / Math.max(1, this.ticks)).toFixed(2),
    };
  }
}

/** Farthest-first seeds, then Lloyd iterations minimizing the sum of squared distances to the nearest
 *  Goblin: no node is left far from every Goblin. */
function spreadStarts(g: Graph, D: Uint16Array, k: number, deadline: number): number[] {
  const n = g.n;
  if (k <= 0) return [];
  let c0 = 0, best = Infinity;
  for (let x = 0; x < n; x++) {
    let s = 0;
    const b = x * n;
    for (let y = 0; y < n; y++) s += D[b + y];
    if (s < best) { best = s; c0 = x; }
  }
  const centers: number[] = [c0];
  const near = new Int32Array(n);
  for (let y = 0; y < n; y++) near[y] = D[c0 * n + y];
  while (centers.length < k) {
    let far = -1, fd = -1;
    for (let y = 0; y < n; y++) if (near[y] > fd && !centers.includes(y)) { fd = near[y]; far = y; }
    if (far < 0) far = centers[centers.length % centers.length];
    centers.push(far);
    for (let y = 0; y < n; y++) near[y] = Math.min(near[y], D[far * n + y]);
  }
  const owner = new Int32Array(n);
  for (let it = 0; it < 30 && now() < deadline; it++) {
    for (let y = 0; y < n; y++) {
      let bo = 0, bd = INF;
      for (let c = 0; c < k; c++) { const d = D[centers[c] * n + y]; if (d < bd) { bd = d; bo = c; } }
      owner[y] = bo;
    }
    let moved = false;
    for (let c = 0; c < k; c++) {
      const mem: number[] = [];
      for (let y = 0; y < n; y++) if (owner[y] === c) mem.push(y);
      if (mem.length === 0) continue;
      let bm = centers[c], bs = Infinity;
      for (const x of mem) {
        let s = 0;
        const b = x * n;
        for (const y of mem) { const d = D[b + y]; s += d * d; }
        if (s < bs) { bs = s; bm = x; }
      }
      if (bm !== centers[c] && !centers.includes(bm)) { centers[c] = bm; moved = true; }
    }
    if (!moved) break;
  }
  return centers;
}

/** Greedily close the roads most Elf shortest paths use, keeping the Elves' map connected. */
function chooseRoadblocks(g: Graph, count: number, deadline: number): number[][] {
  const blocks: number[][] = [];
  if (count <= 0) return blocks;
  const n = g.n;
  const nsrc = Math.min(n, RB_SOURCES);
  const sources: number[] = [];
  for (let i = 0; i < nsrc; i++) sources.push(Math.floor(((i + 0.5) * n) / nsrc));
  const used = new Uint8Array(g.m);
  const batch = Math.max(1, RB_BATCH);
  while (blocks.length < count && now() < deadline) {
    g.setRoadblocks(blocks);
    const eb = g.edgeBetweenness(sources, true);
    const order: number[] = [];
    for (let e = 0; e < g.m; e++) if (!used[e] && eb[e] > 0) order.push(e);
    order.sort((a, b) => eb[b] - eb[a] || a - b);
    if (ROADBLOCKS === "detour") {
      // the busiest roads first, then by traffic x the detour their closure forces on the Elves
      const dist = new Int32Array(n), score = new Map<number, number>();
      for (const e of order.slice(0, RB_SHORT)) {
        const u = g.eu[e], v = g.ev[e], sl = g.slotOf(u, v);
        score.set(e, eb[e] * (g.detour(u, v, sl, g.w[sl] + RB_CAP, dist) - g.w[sl]));
      }
      order.splice(0, Math.min(RB_SHORT, order.length), ...[...score.keys()].sort((a, b) => score.get(b)! - score.get(a)! || a - b));
    }
    let placed = 0;
    for (const e of order.slice(0, 40 * batch)) {
      if (placed >= batch || blocks.length >= count) break;
      g.setRoadblocks([...blocks, [g.eu[e], g.ev[e]]]);
      if (g.elfConnected()) {
        blocks.push([g.eu[e], g.ev[e]]);
        used[e] = 1;
        placed++;
      }
    }
    if (placed === 0) break;
  }
  g.setRoadblocks(blocks);
  return blocks;
}
