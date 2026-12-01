import type { Road } from "./types.ts";

export interface Edge { to: number; weight: number; id: number; }
export interface SearchResult { distance: Float64Array; first: Int32Array; parent: Int32Array; order: number[]; }
export interface RouteResult { first: number; cost: number; expansions: number; complete: boolean; }

export class Heap {
  items: { node: number; priority: number; cost: number }[] = [];
  push(node: number, priority: number, cost = priority): void {
    const item = { node, priority, cost };
    let i = this.items.length;
    this.items.push(item);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(item, this.items[p])) break;
      this.items[i] = this.items[p];
      i = p;
    }
    this.items[i] = item;
  }
  less(a: typeof this.items[number], b: typeof this.items[number]): boolean {
    return a.priority < b.priority || (a.priority === b.priority && (a.cost > b.cost || (a.cost === b.cost && a.node < b.node)));
  }
  pop(): typeof this.items[number] {
    const root = this.items[0];
    const last = this.items.pop()!;
    if (!this.items.length) return root;
    let i = 0;
    while (i * 2 + 1 < this.items.length) {
      let c = i * 2 + 1;
      if (c + 1 < this.items.length && this.less(this.items[c + 1], this.items[c])) c++;
      if (!this.less(this.items[c], last)) break;
      this.items[i] = this.items[c];
      i = c;
    }
    this.items[i] = last;
    return root;
  }
}

export class Graph {
  n: number;
  adj: Edge[][];
  roads: Road[] = [];
  distances: Float64Array[] = [];
  landmarks: number[] = [];
  centrality: Float64Array;
  traffic: Float64Array;

  constructor(raw: Record<string, Record<string, number>>, tiles: number[] = [], slow = 1, blocks: Road[] = []) {
    this.n = Object.keys(raw).length;
    this.adj = Array.from({ length: this.n }, () => []);
    const snow = new Set(tiles), closed = new Set(blocks.map(([u, v]) => Graph.key(u, v)));
    for (let u = 0; u < this.n; u++) for (const [key, base] of Object.entries(raw[u])) {
      const v = Number(key);
      if (v <= u || closed.has(Graph.key(u, v))) continue;
      const weight = snow.has(u) || snow.has(v) ? Math.max(base, slow) : base;
      const id = this.roads.length;
      this.roads.push([u, v]);
      this.adj[u].push({ to: v, weight, id });
      this.adj[v].push({ to: u, weight, id });
    }
    for (const edges of this.adj) edges.sort((a, b) => a.to - b.to);
    this.centrality = new Float64Array(this.n);
    this.traffic = new Float64Array(this.roads.length);
  }
  static key(u: number, v: number): string { return u < v ? u + ":" + v : v + ":" + u; }
  weight(u: number, v: number): number { return this.adj[u].find(e => e.to === v)?.weight ?? Infinity; }
  dijkstra(source: number, blocked = new Set<number>(), goal = -1): SearchResult {
    const distance = new Float64Array(this.n).fill(Infinity);
    const first = new Int32Array(this.n).fill(-1), parent = new Int32Array(this.n).fill(-1);
    const heap = new Heap(), order: number[] = [];
    distance[source] = 0;
    heap.push(source, 0);
    while (heap.items.length) {
      const { node, cost } = heap.pop();
      if (cost !== distance[node]) continue;
      order.push(node);
      if (node === goal) break;
      for (const edge of this.adj[node]) {
        if (blocked.has(edge.id)) continue;
        const next = cost + edge.weight;
        if (next >= distance[edge.to]) continue;
        distance[edge.to] = next;
        parent[edge.to] = node;
        first[edge.to] = node === source ? edge.to : first[node];
        heap.push(edge.to, next);
      }
    }
    return { distance, first, parent, order };
  }
  search(source: number, penalty: (u: number, edge: Edge) => number, legal: Set<number>, limit: number): SearchResult {
    const distance = new Float64Array(this.n).fill(Infinity);
    const first = new Int32Array(this.n).fill(-1), parent = new Int32Array(this.n).fill(-1);
    const heap = new Heap(), order: number[] = [];
    distance[source] = 0; heap.push(source, 0);
    while (heap.items.length && order.length < limit) {
      const { node, cost } = heap.pop();
      if (cost !== distance[node]) continue;
      order.push(node);
      for (const edge of this.adj[node]) {
        if (node === source && !legal.has(edge.to)) continue;
        const extra = penalty(node, edge);
        if (!Number.isFinite(extra) || extra < 0) throw new Error("invalid search penalty");
        const next = cost + edge.weight + extra;
        if (next >= distance[edge.to]) continue;
        distance[edge.to] = next; parent[edge.to] = node;
        first[edge.to] = node === source ? edge.to : first[node];
        heap.push(edge.to, next);
      }
    }
    const settled = new Set(order);
    for (let node = 0; node < this.n; node++) if (!settled.has(node)) distance[node] = Infinity;
    return { distance, first, parent, order };
  }
  searchGoals(source: number, goals: number[], penalty: (u: number, edge: Edge) => number,
    legal: Set<number>, limit: number): SearchResult {
    const distance = new Float64Array(this.n).fill(Infinity);
    const first = new Int32Array(this.n).fill(-1), parent = new Int32Array(this.n).fill(-1);
    const heuristic = new Float64Array(this.n).fill(Infinity);
    const remainingGoals = new Set(goals);
    for (let node = 0; node < this.n; node++) for (const goal of remainingGoals)
      heuristic[node] = Math.min(heuristic[node], this.distance(node, goal));
    const heap = new Heap(), order: number[] = [];
    distance[source] = 0;
    heap.push(source, heuristic[source], 0);
    while (heap.items.length && order.length < limit && remainingGoals.size) {
      const { node, cost } = heap.pop();
      if (cost !== distance[node]) continue;
      order.push(node);
      remainingGoals.delete(node);
      for (const edge of this.adj[node]) {
        if (node === source && !legal.has(edge.to)) continue;
        const extra = penalty(node, edge);
        if (!Number.isFinite(extra) || extra < 0) throw new Error("all-goal A* requires finite nonnegative danger cost");
        const next = cost + edge.weight + extra;
        if (next >= distance[edge.to]) continue;
        distance[edge.to] = next;
        parent[edge.to] = node;
        first[edge.to] = node === source ? edge.to : first[node];
        heap.push(edge.to, next + heuristic[edge.to], next);
      }
    }
    const settled = new Set(order);
    for (let node = 0; node < this.n; node++) if (!settled.has(node)) distance[node] = Infinity;
    return { distance, first, parent, order };
  }
  prepare(): void {
    this.distances = [];
    this.centrality.fill(0);
    this.traffic.fill(0);
    const stride = Math.max(1, Math.floor(this.n / 24));
    for (let root = 0; root < this.n; root++) {
      const tree = this.dijkstra(root);
      this.distances.push(tree.distance);
      if (root % stride !== 0) continue;
      const sizes = new Float64Array(this.n).fill(1);
      for (let i = tree.order.length - 1; i > 0; i--) {
        const u = tree.order[i], p = tree.parent[u];
        if (p < 0) continue;
        sizes[p] += sizes[u];
        this.centrality[u] += sizes[u] - 1;
        const edge = this.adj[u].find(e => e.to === p)!;
        this.traffic[edge.id] += sizes[u];
      }
    }
    const maxNode = Math.max(1, ...this.centrality), maxEdge = Math.max(1, ...this.traffic);
    for (let i = 0; i < this.n; i++) this.centrality[i] /= maxNode;
    for (let i = 0; i < this.traffic.length; i++) this.traffic[i] /= maxEdge;
    this.landmarks = [0];
    const nearest = new Float64Array(this.n).fill(Infinity);
    while (this.landmarks.length < Math.min(8, this.n)) {
      const last = this.landmarks[this.landmarks.length - 1];
      let farthest = 0;
      for (let i = 0; i < this.n; i++) {
        nearest[i] = Math.min(nearest[i], this.distance(last, i));
        if (nearest[i] > nearest[farthest]) farthest = i;
      }
      if (this.landmarks.includes(farthest)) break;
      this.landmarks.push(farthest);
    }
  }
  distance(u: number, v: number): number { return this.distances[u][v]; }
  lowerBound(u: number, goal: number): number {
    let bound = 0;
    for (const landmark of this.landmarks) {
      const a = this.distances[landmark][u], b = this.distances[landmark][goal];
      if (Number.isFinite(a) && Number.isFinite(b)) bound = Math.max(bound, Math.abs(a - b));
    }
    return bound;
  }
  astar(source: number, goal: number, options: {
    limit?: number; penalty?: (u: number, edge: Edge) => number; legal?: Set<number>;
  } = {}): RouteResult {
    if (source === goal) return { first: -1, cost: 0, expansions: 0, complete: true };
    const distance = new Float64Array(this.n).fill(Infinity), first = new Int32Array(this.n).fill(-1);
    const heap = new Heap();
    distance[source] = 0;
    heap.push(source, this.lowerBound(source, goal), 0);
    let expansions = 0, frontier = source, frontierBound = Infinity;
    while (heap.items.length && expansions < (options.limit ?? this.n)) {
      const { node, cost } = heap.pop();
      if (cost !== distance[node]) continue;
      expansions++;
      if (node === goal) return { first: first[node], cost, expansions, complete: true };
      const bound = this.lowerBound(node, goal);
      if (node !== source && bound < frontierBound) { frontier = node; frontierBound = bound; }
      for (const edge of this.adj[node]) {
        if (node === source && options.legal && !options.legal.has(edge.to)) continue;
        const extra = options.penalty?.(node, edge) ?? 0;
        if (!Number.isFinite(extra) || extra < 0) throw new Error("A* requires finite nonnegative penalties");
        const next = cost + edge.weight + extra;
        if (next >= distance[edge.to]) continue;
        distance[edge.to] = next;
        first[edge.to] = node === source ? edge.to : first[node];
        heap.push(edge.to, next + this.lowerBound(edge.to, goal), next);
      }
    }
    return { first: first[frontier], cost: distance[frontier] + this.lowerBound(frontier, goal), expansions, complete: false };
  }
}
