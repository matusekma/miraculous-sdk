// The Elves: deliver along catch-proof paths when one exists, else keep the largest safe region.

import { gobInfo, minField, type Field } from "./fields.ts";
import { Graph, INF, INF16 } from "./graph.ts";
import type {
  Brain, ElfStartsView, Loadout, LoadoutView, Moves, Obs, SlowTilesView, Static,
} from "./protocol.ts";
import { num, OPTIONS } from "./params.ts";
import { continuationCost } from "./planning.ts";
import { DEBUG, log, now } from "./util.ts";

const START_DEST_BONUS = num("e.sb", 8);   // a start's region: an own destination counts as this many extra nodes
const EVADE_DEST_BONUS = num("e.eb", 6);   // the same, when evading
const RISK_W = num("e.risk", 1e6);  // a possible catch, in region nodes
const TRAP = num("e.trap", 12);           // fewer escape nodes than this after a delivery: a trap
const TRAP_W = 1;             // ticks of cost per missing escape node
const HYST = num("e.hyst", 2);            // preference for the previous target / terminal
const MAX_CANDS = 24;         // destinations scored per tick, nearest first
const PRESEL = 32;            // evasion terminals whose region gets computed
const MARGIN_W = num("e.margin", 4);      // evasion preselection: value of each tick of lead over the Goblins...
const MARGIN_CAP = 12;        // ...up to this many
const DEST_W = num("e.dw", 1000);         // evasion: ending on an own destination (it delivers)
const CLUSTER_W = num("e.clw", 0);        // Mode A: ticks of credit per other own destination...
const CLUSTER_R = num("e.clr", 10);       // ...within this many ticks of the target
const MAX_EXTRA = num("e.maxx", 99);       // Mode A may take a delivery path this many extra possible catches...
const LOSS = num("e.loss", 6);             // ...each priced at this many ticks (finite catch economics)
const SEARCH_K = num("e.sk", 6);           // search key = catches * this + ticks (65536: fewest catches first)
const REVERSAL = num("e.rev", 1);          // extra key on a first step back to the node the Elf just left
const DECOYS = num("e.decoy", 0);
const DIFF_A = num("e.da", 1);             // gift difficulty = a * slowest-access road
const DIFF_B = num("e.db", 1);             //   + b * distance to the nearest other own destination
const DIFF_C = num("e.dc", 0.25);          //   + c * distance from the cluster's centre
const ORDER = num("e.order", 1);           // carry order: 1 hardest first, -1 easiest first, 0 by gift id         // with 3+ Elves: this many carry nothing, to draw Goblins
const HORIZON = num("e.h", 8);    // path nodes reached later than this get slack...
const SLACK_K = num("e.k", 2);    // ...of this many ticks per tick beyond it (replanning covers them)

function popcnt(x: number): number {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

export class ElfBrain implements Brain {
  readonly st: Static;
  readonly n: number;
  readonly g: Graph;
  readonly destOf = new Map<number, number>();
  readonly isDest: Uint8Array;
  private Draw: Uint16Array | null = null;
  private De: Uint16Array | null = null;
  private Dg: Uint16Array | null = null;
  private readonly G: Int32Array;
  private readonly forbidGob: Int16Array;  // slot -> Goblin walking that road toward the Elf, or -1
  private readonly mark: Uint8Array;
  private readonly lc: Int32Array;         // risk search, per node (+1 for "wait on the start"):
  private readonly lt: Int32Array;         //   Goblins that could catch, arrival tick,
  private readonly lm: Int32Array;         //   those Goblins as a bitmask, previous node
  private readonly lp: Int32Array;
  private readonly lk: Int32Array;         //   search key, and the penalty part of it
  private readonly lq: Int32Array;
  private readonly cameFrom = new Map<number, number>();
  private readonly hk: Int32Array;
  private readonly hn: Int32Array;
  private hsize = 0;
  private hkey = 0;
  private readonly gsrc = new Int32Array(32);
  private readonly gc = new Int32Array(32);
  private readonly gc0 = new Int32Array(32);
  private K = 0;
  private readonly prevTarget = new Map<number, number>();
  private readonly prevTerminal = new Map<number, number>();
  private readonly guard = new Map<number, number>();
  private readonly prevCarry = new Map<number, number[]>();
  private catches = 0;
  private unexpected = 0;
  private nDeliver = 0;
  private nEvade = 0;
  private nRisky = 0;
  private maxMs = 0;
  private sumMs = 0;
  private ticks = 0;

  constructor(st: Static) {
    this.st = st;
    this.n = st.n_nodes;
    this.g = new Graph(st.graph, this.n);
    this.isDest = new Uint8Array(this.n);
    for (const [gid, node] of Object.entries(st.gift_dests ?? {})) {
      this.destOf.set(+gid, node);
      this.isDest[node] = 1;
    }
    this.G = new Int32Array(this.n);
    this.forbidGob = new Int16Array(this.g.adj.length).fill(-1);
    this.mark = new Uint8Array(this.n);
    this.lc = new Int32Array(this.n + 1);
    this.lt = new Int32Array(this.n + 1);
    this.lm = new Int32Array(this.n + 1);
    this.lp = new Int32Array(this.n + 1);
    this.lk = new Int32Array(this.n + 1);
    this.lq = new Int32Array(this.n + 1);
    this.hk = new Int32Array(2 * this.g.adj.length + this.n + 16);
    this.hn = new Int32Array(2 * this.g.adj.length + this.n + 16);
  }

  /** Bring the distances in line with the slow tiles and roadblocks in force. */
  private ensure(slow: number[], blocks: number[][]): void {
    const g = this.g;
    const s0 = g.slowKey, b0 = g.blockKey;
    g.setSlowTiles(slow, this.st.slow_ticks ?? 1);
    g.setRoadblocks(blocks);
    const slowChanged = g.slowKey !== s0 || this.Dg === null;
    const blockChanged = g.blockKey !== b0 || this.De === null;
    if (slowChanged) this.Dg = g.slowKey === "" && this.Draw ? this.Draw : g.apsp(false);
    if (slowChanged || blockChanged) this.De = g.blockKey === "" ? this.Dg : g.apsp(true);
  }

  // ------------------------------------------------------------------ draft

  loadout(view: LoadoutView): Loadout {
    const t0 = now();
    if (!this.Draw) this.Draw = this.g.apsp(false);
    const D = this.Draw, n = this.n, g = this.g;
    const k = Math.max(1, view.n_elves - (view.n_elves >= 3 ? Math.min(DECOYS, view.n_elves - 1) : 0));
    const gids = [...view.gift_ids].sort((a, b) => a - b);
    const nodes = gids.map((gid) => this.destOf.get(gid) ?? 0);
    const { clusters, medoids } = clusterBalanced(nodes, k, D, n);
    const out: Loadout = {};
    for (let c = 0; c < k; c++) {
      const mem = clusters[c] ?? [];
      const med = medoids[c] ?? -1;
      const diff = new Map<number, number>();
      for (const i of mem) {
        const x = nodes[i];
        let near = INF16;
        for (const j of mem) if (j !== i) near = Math.min(near, D[x * n + nodes[j]]);
        if (near === INF16) near = 0;
        let minW = INF;
        for (let s = g.off[x]; s < g.off[x + 1]; s++) minW = Math.min(minW, g.w[s]);
        const fromMed = med >= 0 ? D[nodes[med] * n + x] : 0;
        diff.set(i, DIFF_A * minW + DIFF_B * Math.min(near, 60) + DIFF_C * fromMed);
      }
      // the hardest gifts first: a catch takes the first one
      const order = [...mem].sort((a, b) => ORDER * (diff.get(b)! - diff.get(a)!) || gids[a] - gids[b]);
      out[String(c)] = order.map((i) => gids[i]);
    }
    for (let c = k; c < view.n_elves; c++) out[String(c)] = [];
    log(`elf loadout in ${(now() - t0).toFixed(0)} ms`);
    return out;
  }

  slowTiles(_view: SlowTilesView): number[] {
    return [];
  }

  elfStarts(view: ElfStartsView): number[] {
    const t0 = now();
    this.ensure(view.slow_tiles ?? [], view.roadblocks ?? []);
    const De = this.De!, Dg = this.Dg!, n = this.n, G = this.G, mark = this.mark;
    const fields: Field[] = view.goblin_starts.map((p) => ({ src: p, c: -1, c0: 0 }));
    minField(fields, Dg, n, G);
    const starts: number[] = [];
    for (let e = 0; e < view.n_elves; e++) {
      const own = (view.carrying[String(e)] ?? []).map((gid) => this.destOf.get(gid) ?? -1).filter((d) => d >= 0);
      for (const d of own) mark[d] = 1;
      let best = -1, bestV = -Infinity;
      for (let s = 0; s < n; s++) {
        if (this.isDest[s] || G[s] < 2) continue;
        const base = s * n;
        let v = 0;
        for (let x = 0; x < n; x++) if (De[base + x] < G[x]) v += 1 + START_DEST_BONUS * mark[x];
        if (v > bestV) { bestV = v; best = s; }
      }
      if (best < 0) {
        let bg = -1;
        for (let s = 0; s < n; s++) if (!this.isDest[s] && G[s] > bg) { bg = G[s]; best = s; }
      }
      for (const d of own) mark[d] = 0;
      starts.push(best >= 0 ? best : view.default_starts[e]);
    }
    log(`elf starts ${starts.join(",")} in ${(now() - t0).toFixed(0)} ms`);
    return starts;
  }

  // ------------------------------------------------------------------ ticks

  act(obs: Obs): Moves {
    const t0 = now();
    this.ensure(obs.slow_tiles ?? [], obs.roadblocks ?? []);
    const n = this.n, Dg = this.Dg!, G = this.G, g = this.g;
    const gobs = obs.goblins.map(gobInfo);
    minField(gobs, Dg, n, G);
    this.K = Math.min(gobs.length, 32);
    for (let i = 0; i < this.K; i++) { this.gsrc[i] = gobs[i].src; this.gc[i] = gobs[i].c; this.gc0[i] = gobs[i].c0; }
    // an Elf must never walk into a road a Goblin is walking toward it
    const forbidden: number[] = [];
    for (let i = 0; i < gobs.length; i++) {
      const gb = gobs[i];
      if (!gb.catching || gb.frm < 0) continue;
      const s = g.slotOf(gb.to, gb.frm);
      if (s >= 0) { this.forbidGob[s] = Math.min(i, 31); forbidden.push(s); }
    }
    this.trackCatches(obs);
    const carrying = obs.carrying ?? {};
    const moves: Moves = [];
    for (const u of obs.my) {
      if (u.node === null || u.node === undefined) { moves.push(null); continue; }
      const own = (carrying[String(u.idx)] ?? []).map((gid) => this.destOf.get(gid) ?? -1).filter((d) => d >= 0);
      const step = this.decide(u.idx, u.node, own, obs.tick);
      moves.push(step !== null && u.legal_targets.includes(step) ? step : null);
    }
    for (const s of forbidden) this.forbidGob[s] = -1;
    const ms = now() - t0;
    this.ticks++; this.sumMs += ms;
    if (ms > this.maxMs) this.maxMs = ms;
    return moves;
  }

  private decide(ei: number, e: number, own: number[], tick: number): number | null {
    const n = this.n, V = n, G = this.G, lc = this.lc, lt = this.lt, mark = this.mark;
    this.riskSearch(e, this.cameFrom.get(ei) ?? -1);
    const base = lc[e];                     // catches that no move avoids
    const lq = this.lq;
    // Mode A: a delivery no Goblin can stop
    const prev = this.prevTarget.get(ei) ?? -1;
    let best = -1, bestCost = Infinity;
    const cands = own.filter((d) => d !== e && lc[d] !== INF && lt[d] <= this.st.t_max - tick && lc[d] - base <= MAX_EXTRA)
      .sort((a, b) => lt[a] + lq[a] + LOSS * (lc[a] - base) - lt[b] - lq[b] - LOSS * (lc[b] - base) || a - b)
      .slice(0, MAX_CANDS);
    const De = this.De!;
    for (const d of cands) {
      const esc = this.escape(d, lt[d], TRAP);
      let cost = lt[d] + lq[d] + LOSS * (lc[d] - base) + (esc < TRAP ? (TRAP - esc) * TRAP_W : 0);
      if (OPTIONS.sequence && this.st.t_max - tick > 100) cost += continuationCost(d, own, De, n);
      if (CLUSTER_W > 0) {
        let near = 0;
        for (const o of own) if (o !== d && De[d * n + o] <= CLUSTER_R) near++;
        cost -= CLUSTER_W * near;
      }
      if (d === prev) cost -= HYST;
      if (cost < bestCost) { bestCost = cost; best = d; }
    }
    if (best >= 0) {
      this.prevTarget.set(ei, best);
      this.nDeliver++;
      if (DEBUG) log(`t${tick} elf${ei}@${e} A -> ${best} t=${lt[best]} risk=${lc[best] - base} base=${base}`);
      return this.commit(ei, e, best, tick);
    }
    // Mode B: reach the spot that the fewest Goblins can contest on the way, then the best region.
    // Staying (node V) is judged over a horizon long enough to leave and to see a destroying Goblin
    // on the spot catch again: sitting among Goblins costs a gift every few ticks.
    this.prevTarget.set(ei, -1);
    for (const d of own) mark[d] = 1;
    const bonus = own.length ? EVADE_DEST_BONUS : 0;
    const stayRisk = this.stayRisk(e);
    const risk = (v: number): number => (v === V ? Math.max(lc[V], stayRisk) : lc[v]);
    const pool: number[] = [];
    const proxy = new Float64Array(n + 1);
    for (let v = 0; v <= n; v++) {
      if (lc[v] === INF || v === e) continue;   // staying is node V, judged with its own risk
      const vv = v === V ? e : v;
      proxy[v] = -RISK_W * risk(v) + MARGIN_W * Math.min(G[vv] - lt[v], MARGIN_CAP) - lt[v] + DEST_W * mark[vv];
      pool.push(v);
    }
    pool.sort((a, b) => proxy[b] - proxy[a] || a - b);
    const prevT = this.prevTerminal.get(ei) ?? -2;
    let term = -1, termScore = -Infinity;
    for (const v of pool.slice(0, PRESEL)) {
      const vv = v === V ? e : v;
      let score = -RISK_W * risk(v) + this.region(vv, lt[v], bonus) - lt[v] + DEST_W * mark[vv];
      if (v === prevT) score += HYST;
      if (score > termScore) { termScore = score; term = v; }
    }
    for (const d of own) mark[d] = 0;
    this.prevTerminal.set(ei, term);
    this.nEvade++;
    if (DEBUG) log(`t${tick} elf${ei}@${e} B -> ${term === V ? "stay" : term} t=${term >= 0 ? lt[term] : -1} risk=${term >= 0 ? risk(term) : -1} base=${base} own=${own.length}`);
    if (term < 0) return null;
    if (risk(term) > 0) this.nRisky++;
    return this.commit(ei, e, term, tick);
  }

  /** Catches an Elf staying on e can expect before it could be gone: over max(its quickest road,
   *  destroy_ticks + 1) ticks, each Goblin catching again whenever its destroy timer runs out. */
  private stayRisk(e: number): number {
    const g = this.g, n = this.n, Dg = this.Dg!;
    let h = INF;
    for (let s = g.off[e]; s < g.off[e + 1]; s++) if (g.elfOk[s]) h = Math.min(h, g.w[s]);
    const cycle = this.st.destroy_ticks + 1;
    h = Math.max(h === INF ? 1 : h, cycle);
    let r = 0;
    for (let i = 0; i < this.K; i++) {
      const s = this.gsrc[i];
      const a = e === s ? this.gc0[i] : this.gc[i] + Dg[s * n + e];
      if (a <= h) r += 1 + Math.floor((h - Math.max(a, 0)) / cycle);
    }
    return r;
  }

  /** The first step toward v (null: stay), remembering whether the model calls that step safe. */
  private commit(ei: number, e: number, v: number, tick: number): number | null {
    const V = this.n, lp = this.lp, lc = this.lc;
    let step: number | null = null;
    if (v !== V && v !== e) {
      let x = v;
      while (lp[x] !== e && lp[x] !== V && lp[x] >= 0) x = lp[x];
      if (lp[x] === e) step = x;
    }
    const first = step === null ? V : step;
    this.guard.set(ei, lc[first] === 0 ? tick + (step === null ? 1 : this.g.weight(e, step)) : -1);
    if (step !== null) this.cameFrom.set(ei, e);
    return step;
  }

  /** Least-risk search from e. Every node gets the path the fewest Goblins could catch it on (a Goblin
   *  counts once along a path: after a catch it is busy destroying), then the earliest. Node n is
   *  "wait one tick on e". */
  private riskSearch(e: number, back: number): void {
    const n = this.n, V = n, g = this.g, off = g.off, adj = g.adj, w = g.w, elfOk = g.elfOk;
    const lc = this.lc, lt = this.lt, lm = this.lm, lp = this.lp, lk = this.lk, lq = this.lq, fg = this.forbidGob;
    lc.fill(INF);
    lp.fill(-1);
    this.hsize = 0;
    const m0 = this.threat(e, 0), mW = this.threat(e, 1);
    lc[e] = popcnt(m0); lt[e] = 0; lm[e] = m0; lq[e] = 0; lk[e] = lc[e] * SEARCH_K;
    this.hpush(lk[e], e);
    lc[V] = popcnt(mW); lt[V] = 1; lm[V] = mW; lq[V] = 0; lk[V] = lc[V] * SEARCH_K + 1;
    this.hpush(lk[V], V);
    while (this.hsize > 0) {
      const u = this.hpop();
      if (this.hkey !== lk[u]) continue;
      const uu = u === V ? e : u, tu = lt[u], mu = lm[u];
      const first = u === e || u === V;          // the walk the Elf commits to now: no slack
      for (let s = off[uu], se = off[uu + 1]; s < se; s++) {
        if (elfOk[s] === 0) continue;
        const v = adj[s], t2 = tu + w[s];
        let m2 = mu | this.threat(v, t2, first);
        const gi = fg[s];
        if (gi >= 0) m2 |= 1 << gi;
        const q2 = lq[u] + (u === e && v === back ? REVERSAL : 0);
        const c2 = popcnt(m2), k2 = c2 * SEARCH_K + t2 + q2;
        if (lc[v] === INF || k2 < lk[v]) {
          lc[v] = c2; lt[v] = t2; lm[v] = m2; lp[v] = u; lq[v] = q2; lk[v] = k2;
          this.hpush(k2, v);
        }
      }
    }
  }

  /** The Goblins that could occupy v in a step <= t (as a bitmask over obs.goblins order). Beyond the
   *  planning horizon the Goblins get slack: the Elf replans every tick before it gets there. */
  private threat(v: number, t: number, first = false): number {
    if (!first && t > HORIZON) t -= Math.floor((t - HORIZON) * SLACK_K);
    if (this.G[v] > t) return 0;
    const n = this.n, Dg = this.Dg!, gs = this.gsrc, gc = this.gc, gc0 = this.gc0;
    let m = 0;
    for (let i = 0; i < this.K; i++) {
      const s = gs[i];
      const a = v === s ? gc0[i] : gc[i] + Dg[s * n + v];
      if (a <= t) m |= 1 << i;
    }
    return m;
  }

  private hpush(k: number, v: number): void {
    const hk = this.hk, hn = this.hn;
    let i = this.hsize++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hk[p] <= k) break;
      hk[i] = hk[p]; hn[i] = hn[p];
      i = p;
    }
    hk[i] = k; hn[i] = v;
  }

  private hpop(): number {
    const hk = this.hk, hn = this.hn;
    const top = hn[0];
    this.hkey = hk[0];
    const m = --this.hsize;
    if (m > 0) {
      const k = hk[m], v = hn[m];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= m) break;
        if (c + 1 < m && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= k) break;
        hk[i] = hk[c]; hn[i] = hn[c];
        i = c;
      }
      hk[i] = k; hn[i] = v;
    }
    return top;
  }

  /** How many nodes the Elf, standing on d at relative time t, still reaches before any Goblin (capped). */
  private escape(d: number, t: number, cap: number): number {
    const De = this.De!, G = this.G, n = this.n, base = d * n;
    let c = 0;
    for (let x = 0; x < n; x++) if (t + De[base + x] < G[x] && ++c >= cap) break;
    return c;
  }

  /** The Elf's region from v at relative time t: nodes it reaches before any Goblin, own destinations
   *  counting 1 + bonus. */
  private region(v: number, t: number, bonus: number): number {
    const De = this.De!, G = this.G, n = this.n, base = v * n, mark = this.mark;
    let r = 0;
    for (let x = 0; x < n; x++) if (t + De[base + x] < G[x]) r += 1 + bonus * mark[x];
    return r;
  }

  /** Count catches, and flag any the safety model said could not happen. */
  private trackCatches(obs: Obs): void {
    const status = new Map<number, string>();
    for (const gf of obs.gifts) status.set(gf.gid, gf.status);
    const carrying = obs.carrying ?? {};
    for (const u of obs.my) {
      const cur = carrying[String(u.idx)] ?? [];
      const prev = this.prevCarry.get(u.idx);
      if (prev) {
        const have = new Set(cur);
        for (const gid of prev) {
          if (have.has(gid)) continue;
          const s = status.get(gid);
          if (s !== "destroying" && s !== "destroyed") continue;
          this.catches++;
          if (obs.tick - 1 <= (this.guard.get(u.idx) ?? -1)) {
            this.unexpected++;
            log(`UNEXPECTED CATCH elf ${u.idx} in step ${obs.tick - 1}`);
          }
        }
      }
      this.prevCarry.set(u.idx, cur.slice());
    }
  }

  stats(): Record<string, unknown> {
    return {
      side: "elf", catches: this.catches, unexpected: this.unexpected,
      deliver: this.nDeliver, evade: this.nEvade, risky: this.nRisky,
      maxMs: +this.maxMs.toFixed(1), avgMs: +(this.sumMs / Math.max(1, this.ticks)).toFixed(2),
    };
  }
}

/** Balanced k-medoids over graph distance: clusters of at most ceil(m / k) destinations. */
function clusterBalanced(nodes: number[], k: number, D: Uint16Array, n: number): { clusters: number[][]; medoids: number[] } {
  const m = nodes.length;
  const clusters: number[][] = Array.from({ length: k }, () => []);
  if (m === 0) return { clusters, medoids: [] };
  const d = (i: number, j: number): number => D[nodes[i] * n + nodes[j]];
  if (k <= 1 || m <= k) {
    for (let i = 0; i < m; i++) clusters[k <= 1 ? 0 : i].push(i);
    return { clusters, medoids: clusters.map((c) => (c.length ? c[0] : -1)) };
  }
  let central = 0, bestSum = Infinity;
  for (let i = 0; i < m; i++) {
    let s = 0;
    for (let j = 0; j < m; j++) s += d(i, j);
    if (s < bestSum) { bestSum = s; central = i; }
  }
  let med: number[] = [central];
  while (med.length < k) {
    let far = -1, fd = -1;
    for (let i = 0; i < m; i++) {
      if (med.includes(i)) continue;
      let md = INF;
      for (const c of med) md = Math.min(md, d(i, c));
      if (md > fd) { fd = md; far = i; }
    }
    med.push(far);
  }
  const cap = Math.ceil(m / k);
  let assign = new Int32Array(m).fill(-1);
  for (let it = 0; it < 30; it++) {
    const pairs: number[][] = [];
    for (let i = 0; i < m; i++) for (let c = 0; c < k; c++) pairs.push([d(i, med[c]), i, c]);
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const size = new Int32Array(k);
    const na = new Int32Array(m).fill(-1);
    for (const [, i, c] of pairs) {
      if (na[i] >= 0 || size[c] >= cap) continue;
      na[i] = c;
      size[c]++;
    }
    const nm = med.slice();
    for (let c = 0; c < k; c++) {
      const mem: number[] = [];
      for (let i = 0; i < m; i++) if (na[i] === c) mem.push(i);
      let bs = Infinity;
      for (const i of mem) {
        let s = 0;
        for (const j of mem) s += d(i, j);
        if (s < bs) { bs = s; nm[c] = i; }
      }
    }
    const same = nm.every((x, c) => x === med[c]) && na.every((x, i) => x === assign[i]);
    assign = na;
    med = nm;
    if (same) break;
  }
  for (let i = 0; i < m; i++) clusters[assign[i]].push(i);
  return { clusters, medoids: med };
}
