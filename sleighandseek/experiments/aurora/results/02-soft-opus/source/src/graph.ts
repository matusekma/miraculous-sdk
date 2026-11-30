// The map: a CSR adjacency with the roads' own weights, the weights in force (slow tiles applied),
// the Elves' open roads (roadblocks removed), and bucket-queue (Dial) shortest paths over them.

export const INF = 0x3fffffff;
export const INF16 = 0xffff;

export class Graph {
  readonly n: number;
  readonly off: Int32Array;     // adjacency of u: slots off[u] .. off[u+1]-1, neighbours ascending
  readonly adj: Int32Array;     // slot -> neighbour
  readonly w0: Int32Array;      // slot -> the road's own weight
  readonly eid: Int32Array;     // slot -> undirected road id
  readonly m: number;
  readonly eu: Int32Array;      // road id -> lower end
  readonly ev: Int32Array;      // road id -> upper end
  readonly w: Int32Array;       // slot -> weight in force: max(w0, slow_ticks) on a road touching a slow tile
  readonly elfOk: Uint8Array;   // slot -> 0 when roadblocked (closed for Elves)
  readonly slow: Uint8Array;    // node -> 1 when a slow tile
  maxW = 1;
  slowKey = "";
  blockKey = "";
  private qNode: Int32Array;
  private qNext: Int32Array;
  private qHead: Int32Array;
  readonly tmp: Int32Array;

  constructor(json: Record<string, Record<string, number>>, n: number) {
    this.n = n;
    const deg = new Int32Array(n);
    for (const k of Object.keys(json)) deg[+k] = Object.keys(json[k]).length;
    const off = new Int32Array(n + 1);
    for (let u = 0; u < n; u++) off[u + 1] = off[u] + deg[u];
    const slots = off[n];
    const adj = new Int32Array(slots);
    const w0 = new Int32Array(slots);
    for (const k of Object.keys(json)) {
      const u = +k;
      const nb = Object.keys(json[k]).map((v) => [+v, json[k][v]]).sort((a, b) => a[0] - b[0]);
      let s = off[u];
      for (const [v, wt] of nb) { adj[s] = v; w0[s] = wt; s++; }
    }
    this.off = off; this.adj = adj; this.w0 = w0;

    const eid = new Int32Array(slots).fill(-1);
    let m = 0;
    for (let u = 0; u < n; u++) for (let s = off[u]; s < off[u + 1]; s++) if (adj[s] > u) eid[s] = m++;
    const eu = new Int32Array(m), ev = new Int32Array(m);
    for (let u = 0; u < n; u++) {
      for (let s = off[u]; s < off[u + 1]; s++) {
        const v = adj[s];
        if (v > u) { eu[eid[s]] = u; ev[eid[s]] = v; }
      }
    }
    for (let u = 0; u < n; u++) {
      for (let s = off[u]; s < off[u + 1]; s++) {
        const v = adj[s];
        if (v < u) { const r = this.slotOf(v, u); eid[s] = r >= 0 ? eid[r] : -1; }
      }
    }
    this.eid = eid; this.m = m; this.eu = eu; this.ev = ev;
    this.w = w0.slice();
    this.elfOk = new Uint8Array(slots).fill(1);
    this.slow = new Uint8Array(n);
    let mx = 1;
    for (let s = 0; s < slots; s++) if (w0[s] > mx) mx = w0[s];
    this.maxW = mx;
    this.qNode = new Int32Array(slots + n + 8);
    this.qNext = new Int32Array(slots + n + 8);
    this.qHead = new Int32Array(Math.max(64, mx + 1));
    this.tmp = new Int32Array(n);
  }

  /** The slot of road u->v in u's adjacency, or -1. */
  slotOf(u: number, v: number): number {
    let lo = this.off[u], hi = this.off[u + 1] - 1;
    const adj = this.adj;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const x = adj[mid];
      if (x === v) return mid;
      if (x < v) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }

  weight(u: number, v: number): number {
    const s = this.slotOf(u, v);
    return s < 0 ? INF : this.w[s];
  }

  /** Apply the slow tiles: every road touching one takes max(its weight, slowTicks). */
  setSlowTiles(tiles: number[], slowTicks: number): void {
    const key = [...tiles].sort((a, b) => a - b).join(",");
    if (key === this.slowKey) return;
    this.slowKey = key;
    this.slow.fill(0);
    for (const t of tiles) if (t >= 0 && t < this.n) this.slow[t] = 1;
    const { off, adj, w0, w, slow } = this;
    let mx = 1;
    for (let u = 0; u < this.n; u++) {
      for (let s = off[u]; s < off[u + 1]; s++) {
        const wt = slow[u] || slow[adj[s]] ? Math.max(w0[s], slowTicks) : w0[s];
        w[s] = wt;
        if (wt > mx) mx = wt;
      }
    }
    this.maxW = mx;
    if (this.qHead.length < mx + 1) this.qHead = new Int32Array(mx + 1);
  }

  /** Close the given roads for the Elves (replacing any earlier roadblocks). */
  setRoadblocks(pairs: number[][]): void {
    const key = pairs.map(([a, b]) => (a < b ? `${a}-${b}` : `${b}-${a}`)).sort().join(",");
    if (key === this.blockKey) return;
    this.blockKey = key;
    this.elfOk.fill(1);
    for (const [u, v] of pairs) {
      const s1 = this.slotOf(u, v), s2 = this.slotOf(v, u);
      if (s1 >= 0) this.elfOk[s1] = 0;
      if (s2 >= 0) this.elfOk[s2] = 0;
    }
  }

  /** Single-source shortest paths (Dial's buckets). `elf` skips roadblocked roads. Returns how many
   *  nodes were settled; with `order`, writes them there in settling (non-decreasing distance) order. */
  sssp(src: number, elf: boolean, out: Int32Array, order: Int32Array | null = null): number {
    const { off, adj, w, elfOk } = this;
    const qn = this.qNode, qx = this.qNext, head = this.qHead;
    const C = this.maxW + 1;
    out.fill(INF);
    head.fill(-1, 0, C);
    out[src] = 0;
    qn[0] = src; qx[0] = -1; head[0] = 0;
    let top = 1, pending = 1, cur = 0, cnt = 0;
    while (pending > 0) {
      const b = cur % C;
      let e = head[b];
      while (e !== -1) {
        head[b] = qx[e];
        pending--;
        const u = qn[e];
        if (out[u] === cur) {
          if (order) order[cnt] = u;
          cnt++;
          for (let s = off[u], se = off[u + 1]; s < se; s++) {
            if (elf && elfOk[s] === 0) continue;
            const v = adj[s];
            const nd = cur + w[s];
            if (nd < out[v]) {
              out[v] = nd;
              const bb = nd % C;
              qn[top] = v; qx[top] = head[bb]; head[bb] = top; top++;
              pending++;
            }
          }
        }
        e = head[b];
      }
      cur++;
    }
    return cnt;
  }

  /** All-pairs distances, row-major (D[src * n + x]), capped at INF16. */
  apsp(elf: boolean): Uint16Array {
    const n = this.n;
    const D = new Uint16Array(n * n);
    const t = this.tmp;
    for (let s = 0; s < n; s++) {
      this.sssp(s, elf, t);
      const base = s * n;
      for (let x = 0; x < n; x++) { const d = t[x]; D[base + x] = d >= INF16 ? INF16 : d; }
    }
    return D;
  }

  /** The Elves' shortest u-v distance without road `skip` (slot of u->v), capped at `cap`. */
  detour(u: number, v: number, skip: number, cap: number, out: Int32Array): number {
    const { off, adj, w, elfOk } = this;
    const qn = this.qNode, qx = this.qNext, head = this.qHead;
    const C = this.maxW + 1;
    const rev = this.slotOf(v, u);
    out.fill(INF);
    head.fill(-1, 0, C);
    out[u] = 0;
    qn[0] = u; qx[0] = -1; head[0] = 0;
    let top = 1, pending = 1, cur = 0;
    while (pending > 0 && cur <= cap) {
      const b = cur % C;
      let e = head[b];
      while (e !== -1) {
        head[b] = qx[e];
        pending--;
        const x = qn[e];
        if (out[x] === cur) {
          if (x === v) return cur;
          for (let s = off[x], se = off[x + 1]; s < se; s++) {
            if (elfOk[s] === 0 || s === skip || s === rev) continue;
            const y = adj[s];
            const nd = cur + w[s];
            if (nd < out[y]) {
              out[y] = nd;
              const bb = nd % C;
              qn[top] = y; qx[top] = head[bb]; head[bb] = top; top++;
              pending++;
            }
          }
        }
        e = head[b];
      }
      cur++;
    }
    return cap;
  }

  /** Is every node reachable from node 0 on the Elves' open roads? */
  elfConnected(): boolean {
    const n = this.n;
    const seen = new Uint8Array(n);
    const stack = new Int32Array(n);
    let sp = 0, cnt = 1;
    seen[0] = 1; stack[sp++] = 0;
    while (sp > 0) {
      const u = stack[--sp];
      for (let s = this.off[u]; s < this.off[u + 1]; s++) {
        if (this.elfOk[s] === 0) continue;
        const v = this.adj[s];
        if (!seen[v]) { seen[v] = 1; cnt++; stack[sp++] = v; }
      }
    }
    return cnt === n;
  }

  /** Brandes edge betweenness from the given sources (weighted shortest paths). */
  edgeBetweenness(sources: number[], elf: boolean): Float64Array {
    const n = this.n, { off, adj, w, elfOk, eid } = this;
    const eb = new Float64Array(this.m);
    const dist = this.tmp;
    const sigma = new Float64Array(n);
    const delta = new Float64Array(n);
    const order = new Int32Array(n);
    for (const src of sources) {
      const cnt = this.sssp(src, elf, dist, order);
      for (let i = 0; i < cnt; i++) { sigma[order[i]] = 0; delta[order[i]] = 0; }
      sigma[src] = 1;
      for (let i = 1; i < cnt; i++) {
        const v = order[i], dv = dist[v];
        let sg = 0;
        for (let s = off[v]; s < off[v + 1]; s++) {
          if (elf && elfOk[s] === 0) continue;
          const u = adj[s];
          if (dist[u] + w[s] === dv) sg += sigma[u];
        }
        sigma[v] = sg;
      }
      for (let i = cnt - 1; i > 0; i--) {
        const v = order[i], dv = dist[v];
        const coef = (1 + delta[v]) / sigma[v];
        for (let s = off[v]; s < off[v + 1]; s++) {
          if (elf && elfOk[s] === 0) continue;
          const u = adj[s];
          if (dist[u] + w[s] === dv) {
            const c = sigma[u] * coef;
            delta[u] += c;
            eb[eid[s]] += c;
          }
        }
      }
    }
    return eb;
  }
}
