import { Graph } from "./graph.ts";
import type { GoblinSetupView, Position, Unit, VisibleObservation } from "./types.ts";

type Forecast = { node: number; time: number; confidence: number };

export class GoblinStrategy {
  graph: Graph;
  maxDwell: number;
  history = new Map<number, number[]>();

  constructor(graph: Graph, maxDwell: number) {
    this.graph = graph;
    this.maxDwell = maxDwell;
  }

  setup(view: GoblinSetupView): { starts: number[]; roadblocks: [number, number][] } {
    const samples = [...new Set([0, Math.floor(this.graph.size / 4), Math.floor(this.graph.size / 2),
      Math.floor(this.graph.size * 3 / 4), this.graph.size - 1])];
    let central = 0;
    let lowest = Infinity;
    for (let node = 0; node < this.graph.size; node++) {
      const cost = samples.reduce((sum, sample) => sum + this.graph.distances(sample)[node], 0);
      if (cost < lowest) { lowest = cost; central = node; }
    }
    const starts = [central];
    const nearest = new Float64Array(this.graph.distances(central));
    while (starts.length < view.n_goblins) {
      let best = 0;
      let highest = -1;
      for (let node = 0; node < this.graph.size; node++) {
        if (nearest[node] > highest) { highest = nearest[node]; best = node; }
      }
      starts.push(best);
      const distances = this.graph.distances(best);
      for (let node = 0; node < this.graph.size; node++) nearest[node] = Math.min(nearest[node], distances[node]);
    }
    for (let iteration = 0; iteration < 2; iteration++) {
      const groups: number[][] = starts.map(() => []);
      for (let node = 0; node < this.graph.size; node++) {
        let best = 0;
        for (let index = 1; index < starts.length; index++) {
          if (this.graph.distances(starts[index])[node] < this.graph.distances(starts[best])[node]) best = index;
        }
        groups[best].push(node);
      }
      for (let index = 0; index < starts.length; index++) {
        const group = groups[index];
        if (group.length === 0) continue;
        const stride = Math.max(1, Math.ceil(group.length / 24));
        const sample = group.filter((_, rank) => rank % stride === 0);
        let best = starts[index];
        let score = Infinity;
        for (const node of sample) {
          const distances = this.graph.distances(node);
          const cost = group.reduce((sum, member) => sum + distances[member], 0);
          if (cost < score) { score = cost; best = node; }
        }
        starts[index] = best;
      }
    }
    return { starts, roadblocks: [] };
  }

  remember(elves: Position[]): void {
    for (const elf of elves) {
      const history = this.history.get(elf.idx) ?? [];
      const node = elf.node ?? elf.transit?.frm;
      if (node !== undefined && node !== history.at(-1)) history.push(node);
      if (history.length > 4) history.shift();
      this.history.set(elf.idx, history);
    }
  }

  forecast(elf: Position, blocks: Set<number>): Forecast[] {
    const transit = elf.transit;
    const node = elf.node ?? transit?.to;
    if (node === undefined) return [];
    const forecasts: Forecast[] = [{ node, time: transit ? transit.weight - transit.progress : 0, confidence: 1 }];
    const history = this.history.get(elf.idx) ?? [];
    let previous = transit?.frm ?? history.at(-2);
    let current = node;
    const reference = history.length >= 2 ? history[0] : previous;
    for (let hop = 0; hop < 3; hop++) {
      let best = -1;
      let highest = -Infinity;
      for (const edge of this.graph.edges[current]) {
        if (edge.to === previous || blocks.has(this.graph.edgeKey(current, edge.to))) continue;
        const momentum = reference === undefined ? 0 :
          (this.graph.distances(reference)[edge.to] - this.graph.distances(reference)[current]) / edge.weight;
        const score = momentum + this.graph.edges[edge.to].length * 0.015 - edge.weight * 0.005;
        if (score > highest) { highest = score; best = edge.to; }
      }
      if (best < 0) break;
      const last = forecasts.at(-1)!;
      forecasts.push({ node: best, time: last.time + this.graph.weight(current, best), confidence: 0.55 ** (hop + 1) });
      previous = current;
      current = best;
    }
    return forecasts;
  }

  moves(obs: VisibleObservation): (number | null)[] {
    this.remember(obs.elves);
    const blocks = new Set(obs.roadblocks.map(([a, b]) => this.graph.edgeKey(a, b)));
    const forecasts = new Map(obs.elves.map(elf => [elf.idx, this.forecast(elf, blocks)]));
    const assigned = new Map<number, number>();
    const reserved = new Map<number, number>();
    const moves: (number | null)[] = obs.my.map(() => null);
    const goblins = new Map(obs.goblins.map(goblin => [goblin.idx, goblin]));
    const available = obs.my.map((unit, index) => ({ unit, index }))
      .filter(({ unit }) => unit.node !== null && unit.legal_targets.length > 0 && (goblins.get(unit.idx)?.destroy_timer ?? 0) === 0)
      .sort((a, b) => this.nearestElf(a.unit, obs.elves) - this.nearestElf(b.unit, obs.elves) || a.unit.idx - b.unit.idx);
    for (const { unit, index } of available) {
      const source = unit.node!;
      const legal = new Set(unit.legal_targets);
      const dwell = goblins.get(unit.idx)?.dwell ?? 0;
      const crossing = obs.elves.find(elf => elf.transit?.to === source && legal.has(elf.transit.frm));
      if (crossing?.transit) {
        moves[index] = crossing.transit.frm;
        assigned.set(crossing.idx, (assigned.get(crossing.idx) ?? 0) + 1);
        continue;
      }
      const colocated = obs.elves.find(elf => elf.node === source);
      if (colocated) {
        moves[index] = dwell < this.maxDwell ? null : unit.legal_targets[0];
        assigned.set(colocated.idx, (assigned.get(colocated.idx) ?? 0) + 1);
        continue;
      }
      let best: Forecast | null = null;
      let bestElf = -1;
      let lowest = Infinity;
      const distances = this.graph.distances(source);
      for (const elf of obs.elves) {
        for (const prediction of forecasts.get(elf.idx) ?? []) {
          const travel = distances[prediction.node];
          const lateness = Math.max(0, travel - prediction.time);
          const excessWait = Math.max(0, prediction.time - travel - this.maxDwell);
          const cost = travel * 0.65 + lateness * 0.55 + excessWait * 0.5
            + prediction.time * 0.15 + (1 - prediction.confidence) * 6
            + (assigned.get(elf.idx) ?? 0) * 5 + (reserved.get(prediction.node) ?? 0) * 1.5;
          if (cost < lowest) { lowest = cost; best = prediction; bestElf = elf.idx; }
        }
      }
      if (!best) {
        moves[index] = unit.legal_targets[0];
        continue;
      }
      assigned.set(bestElf, (assigned.get(bestElf) ?? 0) + 1);
      reserved.set(best.node, (reserved.get(best.node) ?? 0) + 1);
      if (best.node === source && best.time > 0 && best.time <= this.maxDwell - dwell) continue;
      const target = best.node;
      const toTarget = this.graph.distances(target);
      let next = unit.legal_targets[0];
      let score = Infinity;
      for (const neighbor of unit.legal_targets) {
        const cost = this.graph.weight(source, neighbor) + toTarget[neighbor]
          + (reserved.get(neighbor) ?? 0) * 0.25;
        if (cost < score) { score = cost; next = neighbor; }
      }
      moves[index] = next;
    }
    return moves;
  }

  nearestElf(unit: Unit, elves: Position[]): number {
    if (unit.node === null) return Infinity;
    const distances = this.graph.distances(unit.node);
    let nearest = Infinity;
    for (const elf of elves) {
      const node = elf.node ?? elf.transit?.to;
      if (node !== undefined) nearest = Math.min(nearest, distances[node]);
    }
    return nearest;
  }
}
