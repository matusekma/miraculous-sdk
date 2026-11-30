import { Graph } from "./graph.ts";
import { coveringStarts } from "./draft.ts";
import { remember, observeEmpty } from "./movement.ts";
import { featureConfig, policies } from "./generated/policies.ts";
import type { Config } from "./policy.ts";
import type { Memory } from "./movement.ts";
import type { Static, LoadoutView, SlowView, GoblinView, ElfView, Observation, Road } from "./types.ts";

export class Strategy {
  stat: Static;
  config: Config;
  base: Graph;
  elfGraph: Graph;
  goblinGraph: Graph;
  destinations: Record<string, number>;
  memory: Memory = { history: new Map(), targets: new Map(), visits: new Map(), empty: new Set() };

  constructor(stat: Static, config: Config = featureConfig) {
    this.stat = stat;
    this.config = config;
    this.destinations = stat.side === "elf" ? stat.gift_dests ?? {} : {};
    this.base = new Graph(stat.graph);
    this.base.prepare(stat.side === "goblin", config.goblin.goblin_setup.samples);
    this.elfGraph = this.goblinGraph = this.base;
  }

  graphs(tiles: number[], blocks: Road[]): void {
    this.goblinGraph = tiles.length ? new Graph(this.stat.graph, tiles, this.stat.slow_ticks) : this.base;
    if (this.goblinGraph !== this.base) this.goblinGraph.prepare(this.stat.side === "goblin", this.config.goblin.goblin_setup.samples);
    this.elfGraph = blocks.length ? new Graph(this.stat.graph, tiles, this.stat.slow_ticks, blocks) : this.goblinGraph;
    if (this.elfGraph !== this.goblinGraph) this.elfGraph.prepare();
  }

  loadout(view: LoadoutView) {
    return policies.elf.loadout(this.base, this.destinations, view, this.config.elf.loadout);
  }

  slowTiles(_view: SlowView): number[] { return policies.elf.slow_tiles(); }

  goblinSetup(view: GoblinView) {
    this.graphs(view.slow_tiles ?? [], []);
    const roadblocks = policies.goblin.goblin_setup(this.goblinGraph, view, this.config.goblin.goblin_setup);
    this.elfGraph = new Graph(this.stat.graph, view.slow_tiles, this.stat.slow_ticks, roadblocks);
    this.elfGraph.prepare();
    return { starts: coveringStarts(this.goblinGraph, view.n_goblins), roadblocks };
  }

  elfStarts(view: ElfView) {
    this.graphs(view.slow_tiles ?? [], view.roadblocks);
    return policies.elf.elf_starts(this.elfGraph, this.goblinGraph, this.destinations, view, this.config.elf.elf_starts);
  }

  moves(obs: Observation): (number | null)[] {
    if (this.stat.side === "goblin") observeEmpty(this.memory, obs);
    for (const elf of obs.elves) remember(this.memory, elf);
    const choices = this.stat.side === "elf"
      ? policies.elf.movement(obs, this.elfGraph, this.goblinGraph, this.destinations,
        this.memory, this.config.elf.movement, this.stat.t_max)
      : policies.goblin.movement(obs, this.elfGraph, this.goblinGraph,
        this.memory, this.config.goblin.movement, this.stat.goblin_max_dwell);
    return obs.my.map((unit, index) => unit.node !== null && unit.legal_targets.includes(choices[index] as number)
      ? choices[index] : null);
  }
}
