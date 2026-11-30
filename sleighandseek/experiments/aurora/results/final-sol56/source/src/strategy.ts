import { Graph } from "./graph.ts";
import { coverage, insertionRoutes } from "./draft.ts";
import { adaptiveBlocks } from "./roadblocks.ts";
import { ElfController } from "./elf.ts";
import { GoblinController } from "./goblin.ts";
import { featureConfig } from "./generated/feature-config.ts";
import type { StrategyConfig } from "./policy.ts";
import type { ElfView, GoblinView, Loadout, LoadoutView, Observation, SlowView, Static } from "./types.ts";

export class Strategy {
  stat: Static;
  base: Graph;
  hunter: Graph;
  evader: Graph;
  destinations: Record<string, number>;
  config: StrategyConfig;
  elf?: ElfController;
  goblin?: GoblinController;
  constructor(stat: Static, config: StrategyConfig = featureConfig) {
    this.stat = stat; this.config = config;
    this.destinations = stat.side === "elf" ? stat.gift_dests ?? {} : {};
    this.base = new Graph(stat.graph);
    this.base.prepare();
    this.hunter = this.base; this.evader = this.base;
  }
  loadout(view: LoadoutView): Loadout {
    const routes = insertionRoutes(this.base, view.gift_ids, this.destinations, view.n_elves, this.config.elf.loadout.balance);
    for (const route of Object.values(routes)) {
      if (!this.config.elf.loadout.sacrifice) { route.reverse(); continue; }
      const value = new Map(route.map(gift => {
        const distances = route.filter(g => g !== gift).map(g => this.base.distance(this.destinations[g], this.destinations[gift]));
        return [gift, distances.length ? Math.min(...distances) + this.config.elf.loadout.sacrifice * distances.reduce((a, b) => a + b, 0) / distances.length : 0];
      }));
      route.sort((a, b) => value.get(b)! - value.get(a)! || a - b);
    }
    return routes;
  }
  slowTiles(_view: SlowView): number[] { return []; }
  applyTiles(tiles: number[]): void {
    this.hunter = tiles.length ? new Graph(this.stat.graph, tiles, this.stat.slow_ticks ?? 1) : this.base;
    if (this.hunter !== this.base) this.hunter.prepare();
  }
  goblinSetup(view: GoblinView): { starts: number[]; roadblocks: [number, number][] } {
    this.applyTiles(view.slow_tiles ?? []);
    const roadblocks = adaptiveBlocks(this.hunter, view.n_roadblocks, this.config.goblin.goblin_setup.shortlist);
    this.evader = roadblocks.length ? new Graph(this.stat.graph, view.slow_tiles ?? [], this.stat.slow_ticks ?? 1, roadblocks) : this.hunter;
    if (this.evader !== this.hunter) this.evader.prepare();
    this.goblin = new GoblinController(this.hunter, this.evader, this.stat.t_max, this.stat.goblin_max_dwell, this.config.goblin);
    return { starts: coverage(this.hunter, view.n_goblins), roadblocks };
  }
  elfStarts(view: ElfView): number[] {
    this.applyTiles(view.slow_tiles ?? []);
    this.evader = view.roadblocks.length ? new Graph(this.stat.graph, view.slow_tiles ?? [], this.stat.slow_ticks ?? 1, view.roadblocks) : this.hunter;
    if (this.evader !== this.hunter) this.evader.prepare();
    const banned = new Set(Object.values(this.destinations));
    const safety = new Float64Array(this.base.n).fill(Infinity);
    for (const goblin of view.goblin_starts) for (let node = 0; node < this.base.n; node++)
      safety[node] = Math.min(safety[node], this.hunter.distance(goblin, node));
    const starts: number[] = [];
    const opening = this.config.elf.elf_starts;
    const selectTerritory = opening.policy === "safe-region"
      || (opening.policy === "adaptive-start" && view.n_elves >= opening.team_min && view.n_elves <= opening.team_max);
    const evaluateTerritory = opening.policy !== "safe-burst";
    for (let elf = 0; elf < view.n_elves; elf++) {
      const gifts = view.carrying[elf] ?? [];
      const goals = new Set(gifts.map(gift => this.destinations[gift]));
      let burstCost = Infinity, burstNode = view.default_starts[elf], burstRegion = 0;
      let territoryRegion = -Infinity, territoryCost = Infinity, territoryNode = burstNode;
      for (let node = 0; node < this.base.n; node++) {
        if (banned.has(node) || view.goblin_starts.includes(node)) continue;
        let cursor = node, elapsed = 0, benefit = 0;
        const used = new Set<number>();
        for (let step = 0; step < Math.min(3, gifts.length); step++) {
          let selected = -1, distance = Infinity;
          for (const gift of gifts) {
            if (used.has(gift)) continue;
            const travel = this.evader.distance(cursor, this.destinations[gift]);
            if (travel < distance) { selected = gift; distance = travel; }
          }
          if (selected < 0) break;
          used.add(selected); cursor = this.destinations[selected]; elapsed += distance;
          benefit += Math.min(9, Math.max(-9, safety[cursor] - elapsed)) / (1 + step * 0.4);
        }
        const first = gifts.length ? Math.min(...gifts.map(g => this.evader.distance(node, this.destinations[g]))) : 0;
        const crowd = starts.reduce((sum, other) => sum + Math.max(0, 10 - this.evader.distance(node, other)), 0);
        const cost = first + elapsed * 0.14 - benefit * 0.65 - Math.min(40, safety[node]) * opening.safety
          + crowd + (safety[node] < 4 ? 60 : 0) + (this.evader.adj[node].length < 2 ? 10 : 0);
        let region = 0;
        if (evaluateTerritory) {
          const distances = this.evader.distances[node];
          for (let goal = 0; goal < this.base.n; goal++) if (distances[goal] < safety[goal] - 1)
            region += 1 + (goals.has(goal) ? opening.territory : 0);
        }
        if (cost < burstCost) { burstCost = cost; burstNode = node; burstRegion = region; }
        if (evaluateTerritory && (region > territoryRegion || (region === territoryRegion && cost < territoryCost))) {
          territoryRegion = region; territoryCost = cost; territoryNode = node;
        }
      }
      const territoryGain = territoryRegion - burstRegion;
      const teamTerritory = opening.policy === "adaptive-start" && selectTerritory
        && territoryCost - burstCost <= opening.territory_cost;
      const gainTerritory = opening.policy === "adaptive-start" && !selectTerritory
        && territoryGain >= opening.territory_gain;
      starts.push(opening.policy === "safe-region" || teamTerritory || gainTerritory ? territoryNode : burstNode);
    }
    this.elf = new ElfController(this.evader, this.hunter, this.destinations, this.stat.t_max, this.config.elf);
    return starts;
  }
  moves(obs: Observation): (number | null)[] {
    const choices = this.stat.side === "elf" ? this.elf!.moves(obs) : this.goblin!.moves({
      tick: obs.tick, score: obs.score, elves: obs.elves.map(({ idx, node, transit }) => ({ idx, node, transit })),
      goblins: obs.goblins, my: obs.my
    });
    return obs.my.map((unit, index) => unit.node !== null && unit.legal_targets.includes(choices[index] as number) ? choices[index] : null);
  }
}
