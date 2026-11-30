import { Graph, MinHeap } from "./graph.ts";
import type { ElfObservation, ElfStartsView, Goblin, Loadout, Unit } from "./types.ts";

export class ElfStrategy {
  graph: Graph;
  goblinGraph: Graph;
  destinations: Record<string, number>;
  tMax: number;
  targets = new Map<number, number>();
  previous = new Map<number, number>();

  constructor(graph: Graph, goblinGraph: Graph, destinations: Record<string, number>, tMax: number) {
    this.graph = graph;
    this.goblinGraph = goblinGraph;
    this.destinations = destinations;
    this.tMax = tMax;
  }

  loadout(giftIds: number[], count: number): Loadout {
    const ids = [...giftIds].sort((a, b) => a - b);
    const groups: number[][] = Array.from({ length: count }, () => []);
    if (ids.length === 0) return Object.fromEntries(groups.map((group, index) => [String(index), group]));
    const centers = [this.destinations[ids[0]]];
    while (centers.length < count) {
      let best = ids[0];
      let farthest = -1;
      for (const id of ids) {
        const node = this.destinations[id];
        const distance = Math.min(...centers.map(center => this.graph.distances(center)[node]));
        if (distance > farthest) { best = id; farthest = distance; }
      }
      centers.push(this.destinations[best]);
    }
    const capacity = Math.max(1, Math.ceil(ids.length / count * 1.25));
    for (let iteration = 0; iteration < 4; iteration++) {
      for (const group of groups) group.length = 0;
      const choices = ids.map(id => {
        const distances = centers.map((center, index) => ({ index, distance: this.graph.distances(center)[this.destinations[id]] }))
          .sort((a, b) => a.distance - b.distance || a.index - b.index);
        return { id, distances, margin: count > 1 ? distances[1].distance - distances[0].distance : 0 };
      }).sort((a, b) => b.margin - a.margin || a.id - b.id);
      for (const choice of choices) {
        const selected = choice.distances.find(option => groups[option.index].length < capacity)!;
        groups[selected.index].push(choice.id);
      }
      for (let index = 0; index < count; index++) {
        if (groups[index].length === 0) continue;
        centers[index] = this.medoid(groups[index]);
      }
    }
    return Object.fromEntries(groups.map((group, index) => {
      const costs = new Map(group.map(id => [id, group.reduce((sum, other) =>
        sum + this.graph.distances(this.destinations[id])[this.destinations[other]], 0)]));
      group.sort((a, b) => costs.get(b)! - costs.get(a)! || a - b);
      return [String(index), group];
    }));
  }

  medoid(ids: number[]): number {
    let best = this.destinations[ids[0]];
    let lowest = Infinity;
    for (const id of ids) {
      const node = this.destinations[id];
      const distances = this.graph.distances(node);
      const cost = ids.reduce((sum, other) => sum + distances[this.destinations[other]], 0);
      if (cost < lowest) { lowest = cost; best = node; }
    }
    return best;
  }

  starts(view: ElfStartsView): number[] {
    const banned = new Set(Object.values(this.destinations));
    const occupied = new Set(view.goblin_starts);
    const threat = this.goblinGraph.arrivals(view.goblin_starts.map(node => [node, 0]));
    return Array.from({ length: view.n_elves }, (_, index) => {
      const gifts = view.carrying[String(index)] ?? [];
      let best = -1;
      let lowest = Infinity;
      for (let node = 0; node < this.graph.size; node++) {
        if (banned.has(node)) continue;
        const nearest = [Infinity, Infinity, Infinity];
        for (const gift of gifts) {
          const distance = this.graph.distances(this.destinations[gift])[node];
          if (distance < nearest[0]) { nearest[2] = nearest[1]; nearest[1] = nearest[0]; nearest[0] = distance; }
          else if (distance < nearest[1]) { nearest[2] = nearest[1]; nearest[1] = distance; }
          else if (distance < nearest[2]) nearest[2] = distance;
        }
        const route = nearest.reduce((sum, distance, rank) => sum + (Number.isFinite(distance) ? distance * [1, 0.35, 0.15][rank] : 0), 0);
        const risk = occupied.has(node) ? 100000 : Math.max(0, 16 - threat[node]) * 2.5;
        const cost = route + risk - Math.min(40, threat[node]) * 0.2;
        if (cost < lowest) { lowest = cost; best = node; }
      }
      return best;
    });
  }

  moves(obs: ElfObservation): (number | null)[] {
    const seeds: [number, number][] = [];
    for (const goblin of obs.goblins) {
      const delay = goblin.destroy_timer > 0 ? goblin.destroy_timer + 1 : 0;
      if (goblin.node !== null) seeds.push([goblin.node, delay]);
      else if (goblin.transit) seeds.push([goblin.transit.to,
        goblin.transit.weight - goblin.transit.progress + delay]);
    }
    const threat = this.goblinGraph.arrivals(seeds);
    return obs.my.map(unit => this.move(unit, obs, threat));
  }

  immediateRisk(from: number, to: number, weight: number, goblins: Goblin[]): number {
    let risk = 0;
    for (const goblin of goblins) {
      if (goblin.destroy_timer > 0) continue;
      if (goblin.node === from) risk += 1;
      if (goblin.node === to) risk += 1;
      const transit = goblin.transit;
      if (!transit) continue;
      if (transit.frm === to && transit.to === from) risk += 1;
      else if (transit.to === to && transit.weight - transit.progress === weight) risk += 1;
      else if (transit.to === from && transit.weight - transit.progress <= 1) risk += 1;
    }
    return risk;
  }

  move(unit: Unit, obs: ElfObservation, threat: Float64Array): number | null {
    if (unit.node === null || unit.legal_targets.length === 0) return null;
    const carrying = obs.carrying[String(unit.idx)] ?? [];
    if (carrying.length === 0) return null;
    const source = unit.node;
    if (carrying.some(id => this.destinations[id] === source)) return null;
    const cost = new Float64Array(this.graph.size).fill(Infinity);
    const elapsed = new Float64Array(this.graph.size).fill(Infinity);
    const first = new Int32Array(this.graph.size).fill(-1);
    const heap = new MinHeap();
    const remaining = this.tMax - obs.tick;
    const lossWeight = (10 + Math.min(10, carrying.length / 6)) * (remaining < 80 ? 0.5 : 1);
    const legal = new Set(unit.legal_targets);
    cost[source] = 0;
    elapsed[source] = 0;
    heap.push(source, 0);
    let item: [number, number] | null;
    while ((item = heap.pop()) !== null) {
      const [node, current] = item;
      if (current !== cost[node]) continue;
      for (const edge of this.graph.edges[node]) {
        if (node === source && !legal.has(edge.to)) continue;
        const arrival = elapsed[node] + edge.weight;
        const early = Math.max(0, 1 - elapsed[node] / 24);
        const gap = threat[edge.to] - arrival;
        const exposure = gap <= 1 ? 1 : gap < 9 ? (9 - gap) / 8 : 0;
        const direct = node === source ? this.immediateRisk(source, edge.to, edge.weight, obs.goblins) * 70 : 0;
        const backtrack = node === source && this.previous.get(unit.idx) === edge.to ? 0.8 : 0;
        const next = current + edge.weight + early * lossWeight * exposure + direct + backtrack;
        if (next >= cost[edge.to]) continue;
        cost[edge.to] = next;
        elapsed[edge.to] = arrival;
        first[edge.to] = node === source ? edge.to : first[node];
        heap.push(edge.to, next);
      }
    }
    let best = -1;
    let lowest = Infinity;
    for (const gift of carrying) {
      const dest = this.destinations[gift];
      if (elapsed[dest] > remaining || first[dest] < 0) continue;
      let onward = Infinity;
      if (carrying.length > 1) {
        const distances = this.graph.distances(dest);
        for (const other of carrying) if (other !== gift) onward = Math.min(onward, distances[this.destinations[other]]);
      }
      const continuation = Number.isFinite(onward) ? onward * 0.18 : 0;
      const persistence = this.targets.get(unit.idx) === gift ? 2 : 0;
      const score = cost[dest] + continuation - persistence;
      if (score < lowest) { lowest = score; best = gift; }
    }
    if (best < 0) return null;
    this.targets.set(unit.idx, best);
    const next = first[this.destinations[best]];
    if (!legal.has(next)) return null;
    this.previous.set(unit.idx, source);
    return next;
  }
}
