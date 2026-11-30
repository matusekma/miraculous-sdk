// A simple baseline for benchmarking (`node bot.ts --greedy`): Elves walk to their nearest destination,
// sidestepping a Goblin that could catch them on the next node; Goblins chase the nearest Elf.

import { elfField, fieldAt, gobInfo, minField } from "./fields.ts";
import { Graph, INF } from "./graph.ts";
import type {
  Brain, ElfStartsView, GoblinSetup, GoblinSetupView, Loadout, LoadoutView, Moves, Obs, Static,
} from "./protocol.ts";

export class GreedyBrain implements Brain {
  readonly st: Static;
  readonly n: number;
  readonly g: Graph;
  private readonly destOf = new Map<number, number>();
  private De: Uint16Array | null = null;
  private Dg: Uint16Array | null = null;
  private readonly G: Int32Array;

  constructor(st: Static) {
    this.st = st;
    this.n = st.n_nodes;
    this.g = new Graph(st.graph, this.n);
    for (const [gid, node] of Object.entries(st.gift_dests ?? {})) this.destOf.set(+gid, node);
    this.G = new Int32Array(this.n);
  }

  private ensure(slow: number[], blocks: number[][]): void {
    const g = this.g;
    const s0 = g.slowKey, b0 = g.blockKey;
    g.setSlowTiles(slow, this.st.slow_ticks ?? 1);
    g.setRoadblocks(blocks);
    if (g.slowKey !== s0 || this.Dg === null) { this.Dg = g.apsp(false); this.De = null; }
    if (g.blockKey !== b0 || this.De === null) this.De = g.blockKey === "" ? this.Dg : g.apsp(true);
  }

  loadout(view: LoadoutView): Loadout {
    const gids = [...view.gift_ids].sort((a, b) => a - b);
    const out: Loadout = {};
    for (let i = 0; i < view.n_elves; i++) out[String(i)] = gids.filter((_, k) => k % view.n_elves === i);
    return out;
  }

  slowTiles(): number[] {
    return [];
  }

  goblinSetup(view: GoblinSetupView): GoblinSetup {
    this.ensure(view.slow_tiles ?? [], []);
    return { starts: view.default_starts, roadblocks: [] };
  }

  elfStarts(view: ElfStartsView): number[] {
    this.ensure(view.slow_tiles ?? [], view.roadblocks ?? []);
    return view.default_starts;
  }

  act(obs: Obs): Moves {
    this.ensure(obs.slow_tiles ?? [], obs.roadblocks ?? []);
    return this.st.side === "elf" ? this.elfMoves(obs) : this.goblinMoves(obs);
  }

  private elfMoves(obs: Obs): Moves {
    const n = this.n, De = this.De!, Dg = this.Dg!, G = this.G, g = this.g;
    const gobs = obs.goblins.map(gobInfo);
    minField(gobs, Dg, n, G);
    const carrying = obs.carrying ?? {};
    return obs.my.map((u) => {
      if (u.node === null) return null;
      const e = u.node;
      const own = (carrying[String(u.idx)] ?? []).map((gid) => this.destOf.get(gid) ?? -1).filter((d) => d >= 0);
      if (own.length === 0) return null;
      let tgt = own[0];
      for (const d of own) if (De[e * n + d] < De[e * n + tgt]) tgt = d;
      let best: number | null = null;
      let bestScore = De[e * n + tgt] + 1 + (G[e] <= 1 ? 1000 : 0);
      for (const z of u.legal_targets) {
        const w = g.weight(e, z);
        const score = w + De[z * n + tgt] + (G[z] <= w ? 1000 : 0);
        if (score < bestScore) { bestScore = score; best = z; }
      }
      return best;
    });
  }

  private goblinMoves(obs: Obs): Moves {
    const n = this.n, Dg = this.Dg!, g = this.g;
    const elves = obs.elves.map(elfField);
    const gobs = new Map(obs.goblins.map((gb) => [gb.idx, gobInfo(gb)]));
    const maxDwell = this.st.goblin_max_dwell > 0 ? this.st.goblin_max_dwell : 1 << 30;
    return obs.my.map((u) => {
      const gb = gobs.get(u.idx);
      if (u.node === null || !gb || !gb.deciding) return null;
      const p = u.node;
      let tgt = -1, td = INF;
      for (const ef of elves) {
        const d = Dg[p * n + ef.src] + ef.base;
        if (d < td) { td = d; tgt = ef.src; }
      }
      if (tgt < 0) return null;
      let best: number | null = null;
      let bestScore = p === tgt && gb.dwell < maxDwell ? -1 : INF;
      for (const q of u.legal_targets) {
        const score = fieldAt({ src: q, c: g.weight(p, q) - 1, c0: g.weight(p, q) - 1 }, Dg, n, tgt);
        if (score < bestScore) { bestScore = score; best = q; }
      }
      return best;
    });
  }
}
