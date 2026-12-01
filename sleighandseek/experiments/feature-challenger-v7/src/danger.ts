import type { Edge } from "./graph.ts";
import { Graph } from "./graph.ts";
import type { Goblin } from "./types.ts";

const endpoint = (goblin: Goblin): number => goblin.node ?? goblin.transit!.to;
const transitRemaining = (goblin: Goblin): number => goblin.transit
  ? goblin.transit.weight - goblin.transit.progress : 0;

export interface DangerParameters {
  risk: number;
  horizon: number;
  loss: number;
  reversal: number;
}

export class PublicDanger {
  readonly observed: Float64Array;
  readonly eta: Float64Array;
  readonly projected: Float64Array;
  readonly graph: Graph;
  readonly hunter: Graph;
  readonly goblins: Goblin[];
  readonly previous: ReadonlyMap<number, number>;
  constructor(graph: Graph, hunter: Graph, goblins: Goblin[], previous: ReadonlyMap<number, number>) {
    this.graph = graph;
    this.hunter = hunter;
    this.goblins = goblins;
    this.previous = previous;
    this.observed = new Float64Array(graph.n).fill(Infinity);
    this.eta = new Float64Array(graph.n).fill(Infinity);
    this.projected = new Float64Array(graph.n).fill(Infinity);
    for (const goblin of goblins) this.addGoblin(goblin);
  }
  private addGoblin(goblin: Goblin): void {
    const source = endpoint(goblin);
    const delay = transitRemaining(goblin) + goblin.destroy_timer;
    const distances = this.hunter.distances[source];
    for (let node = 0; node < this.graph.n; node++) {
      const arrival = delay + distances[node] - (node === source ? 0 : 1);
      this.observed[node] = Math.min(this.observed[node], arrival);
      this.eta[node] = Math.min(this.eta[node], arrival);
    }
    if (goblin.destroy_timer > 0) return;
    const behind = goblin.transit?.frm ?? this.previous.get(goblin.idx);
    if (behind === undefined || behind === source) return;
    const candidates = this.hunter.adj[source].filter(edge => edge.to !== behind);
    for (const edge of candidates) {
      const continuation = Math.max(0, delay + edge.weight - 2);
      const row = this.hunter.distances[edge.to];
      for (let node = 0; node < this.graph.n; node++)
        this.projected[node] = Math.min(this.projected[node], continuation + row[node]);
    }
    for (let node = 0; node < this.graph.n; node++)
      this.eta[node] = Math.min(this.eta[node], this.projected[node]);
  }
  oppositeRoadCost(from: number, edge: Edge, loss: number): number {
    let cost = 0;
    for (const goblin of this.goblins) {
      if (goblin.destroy_timer > 0) continue;
      const transit = goblin.transit;
      const certain = goblin.node === from || (transit?.to === from && transitRemaining(goblin) <= 1)
        || (transit?.frm === edge.to && transit.to === from);
      if (certain) cost += loss;
      else if (transit?.to === edge.to && transitRemaining(goblin) === edge.weight) cost += loss * 0.6;
    }
    return cost;
  }
  edgeCost(source: number, u: number, edge: Edge, parameters: DangerParameters,
    back: number, visits: readonly number[]): number {
    const baseArrival = this.graph.distance(source, u) + edge.weight;
    const gap = this.eta[edge.to] - baseArrival;
    const attenuation = Math.exp(-this.graph.distance(source, u) / parameters.horizon);
    let cost = parameters.risk * Math.exp(-Math.max(0, gap) / 5) * attenuation;
    const openDistance = this.hunter.distance(source, edge.to);
    const blockedDistance = this.graph.distance(source, edge.to);
    if (Number.isFinite(openDistance) && blockedDistance > openDistance)
      cost += parameters.risk * Math.min(1, (blockedDistance - openDistance) / parameters.horizon) * attenuation;
    if (u === source) {
      cost += this.oppositeRoadCost(source, edge, parameters.loss);
      if (edge.to === back) cost += parameters.reversal;
      const exits = this.graph.adj[edge.to].filter(next => next.to !== source
        && this.eta[next.to] > edge.weight + next.weight + 1).length;
      if (!exits && this.eta[edge.to] <= edge.weight + 3) cost += parameters.risk * 0.75;
      cost += visits.filter(node => node === edge.to).length * parameters.reversal;
    }
    if (!Number.isFinite(cost) || cost < 0) throw new Error("danger cost must be finite and nonnegative");
    return cost;
  }
}
