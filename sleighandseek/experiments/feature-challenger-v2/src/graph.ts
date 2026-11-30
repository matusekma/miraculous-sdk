import type { Road } from "./types.ts";

export interface Edge { to: number; weight: number; id: number; }
export interface Search { distance: Float64Array; parent: Int32Array; first: Int32Array; order: number[]; }

class MinHeap {
  nodes: number[] = [];
  costs: number[] = [];

  push(node: number, cost: number): void {
    let i = this.nodes.length;
    this.nodes.push(node);
    this.costs.push(cost);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.costs[p] < cost || (this.costs[p] === cost && this.nodes[p] <= node)) break;
      this.nodes[i] = this.nodes[p];
      this.costs[i] = this.costs[p];
      i = p;
    }
    this.nodes[i] = node;
    this.costs[i] = cost;
  }

  pop(): [number, number] {
    const result: [number, number] = [this.nodes[0], this.costs[0]];
    const node = this.nodes.pop()!;
    const cost = this.costs.pop()!;
    if (this.nodes.length === 0) return result;
    let i = 0;
    while (2 * i + 1 < this.nodes.length) {
      let c = 2 * i + 1;
      if (c + 1 < this.nodes.length && (this.costs[c + 1] < this.costs[c] ||
        (this.costs[c + 1] === this.costs[c] && this.nodes[c + 1] < this.nodes[c]))) c++;
      if (cost < this.costs[c] || (cost === this.costs[c] && node <= this.nodes[c])) break;
      this.nodes[i] = this.nodes[c];
      this.costs[i] = this.costs[c];
      i = c;
    }
    this.nodes[i] = node;
    this.costs[i] = cost;
    return result;
  }
}

export class Graph {
  n: number;
  adj: Edge[][];
  roads: Road[];
  roadIds: Map<string, number>;
  distances: Float64Array[] = [];
  centrality: Float64Array;
  traffic: Float64Array;

  constructor(raw: Record<string, Record<string, number>>, tiles: number[] = [], slow = 1, blocks: Road[] = []) {
    this.n = Object.keys(raw).length;
    this.adj = Array.from({ length: this.n }, () => []);
    this.roads = [];
    this.roadIds = new Map();
    const snow = new Set(tiles);
    const closed = new Set(blocks.map(([a, b]) => Graph.key(a, b)));
    for (let u = 0; u < this.n; u++) {
      for (const [key, baseWeight] of Object.entries(raw[u])) {
        const v = Number(key);
        if (v <= u || closed.has(Graph.key(u, v))) continue;
        const weight = snow.has(u) || snow.has(v) ? Math.max(baseWeight, slow) : baseWeight;
        const id = this.roads.length;
        this.roads.push([u, v]);
        this.roadIds.set(Graph.key(u, v), id);
        this.adj[u].push({ to: v, weight, id });
        this.adj[v].push({ to: u, weight, id });
      }
    }
    for (const edges of this.adj) edges.sort((a, b) => a.to - b.to);
    this.centrality = new Float64Array(this.n);
    this.traffic = new Float64Array(this.roads.length);
  }

  static key(a: number, b: number): string { return a < b ? a + ":" + b : b + ":" + a; }

  search(source: number, blocked?: Set<number>, target = -1,
    penalty?: (from: number, edge: Edge) => number): Search {
    const distance = new Float64Array(this.n).fill(Infinity);
    const parent = new Int32Array(this.n).fill(-1);
    const first = new Int32Array(this.n).fill(-1);
    const order: number[] = [];
    const heap = new MinHeap();
    distance[source] = 0;
    heap.push(source, 0);
    while (heap.nodes.length) {
      const [u, cost] = heap.pop();
      if (cost !== distance[u]) continue;
      order.push(u);
      if (u === target) break;
      for (const edge of this.adj[u]) {
        if (blocked?.has(edge.id)) continue;
        const next = cost + edge.weight + (penalty ? penalty(u, edge) : 0);
        if (next >= distance[edge.to]) continue;
        distance[edge.to] = next;
        parent[edge.to] = u;
        first[edge.to] = u === source ? edge.to : first[u];
        heap.push(edge.to, next);
      }
    }
    return { distance, parent, first, order };
  }

  prepare(withCentrality = false, sampleCount = this.n): void {
    this.distances = Array.from({ length: this.n }, (_, u) => this.search(u).distance);
    if (!withCentrality) return;
    const samples = Math.min(sampleCount, this.n);
    for (let s = 0; s < samples; s++) {
      const root = Math.floor(s * this.n / samples);
      const { parent, order } = this.search(root);
      const count = new Float64Array(this.n).fill(1);
      for (let i = order.length - 1; i > 0; i--) {
        const u = order[i];
        const p = parent[u];
        if (p < 0) continue;
        count[p] += count[u];
        this.centrality[u] += count[u] - 1;
        this.traffic[this.roadIds.get(Graph.key(u, p))!] += count[u];
      }
    }
    const max = Math.max(1, ...this.centrality);
    for (let u = 0; u < this.n; u++) this.centrality[u] /= max;
    const edgeMax = Math.max(1, ...this.traffic);
    for (let e = 0; e < this.traffic.length; e++) this.traffic[e] /= edgeMax;
  }

  distance(a: number, b: number): number { return this.distances[a][b]; }

  weight(a: number, b: number): number {
    return this.adj[a].find(edge => edge.to === b)?.weight ?? Infinity;
  }

  path(a: number, b: number): number[] {
    const path = [a];
    while (a !== b && path.length <= this.n) {
      const edge = this.adj[a].find(e => e.weight + this.distance(e.to, b) === this.distance(a, b));
      if (!edge) break;
      a = edge.to;
      path.push(a);
    }
    return path;
  }
}
