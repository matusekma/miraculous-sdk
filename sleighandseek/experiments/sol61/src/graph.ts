type Edge = { to: number; weight: number };

export class MinHeap {
  nodes: number[] = [];
  costs: number[] = [];

  push(node: number, cost: number): void {
    let index = this.nodes.length;
    this.nodes.push(node);
    this.costs.push(cost);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.costs[parent] <= cost) break;
      this.nodes[index] = this.nodes[parent];
      this.costs[index] = this.costs[parent];
      index = parent;
    }
    this.nodes[index] = node;
    this.costs[index] = cost;
  }

  pop(): [number, number] | null {
    if (this.nodes.length === 0) return null;
    const result: [number, number] = [this.nodes[0], this.costs[0]];
    const node = this.nodes.pop()!;
    const cost = this.costs.pop()!;
    const size = this.nodes.length;
    if (size === 0) return result;
    let index = 0;
    while (index * 2 + 1 < size) {
      let child = index * 2 + 1;
      if (child + 1 < size && this.costs[child + 1] < this.costs[child]) child++;
      if (this.costs[child] >= cost) break;
      this.nodes[index] = this.nodes[child];
      this.costs[index] = this.costs[child];
      index = child;
    }
    this.nodes[index] = node;
    this.costs[index] = cost;
    return result;
  }
}

export class Graph {
  size: number;
  base: Edge[][];
  edges: Edge[][];
  rows: (Float64Array | undefined)[] = [];
  signature = "";

  constructor(raw: Record<string, Record<string, number>>, size: number) {
    this.size = size;
    this.base = Array.from({ length: size }, (_, node) =>
      Object.entries(raw[String(node)] ?? {}).map(([to, weight]) => ({ to: Number(to), weight }))
        .sort((a, b) => a.to - b.to));
    this.edges = this.base;
  }

  configure(tiles: number[], slowTicks: number, blocks: [number, number][] = []): void {
    const signature = JSON.stringify([[...tiles].sort((a, b) => a - b), slowTicks,
      blocks.map(([a, b]) => a < b ? [a, b] : [b, a]).sort((a, b) => a[0] - b[0] || a[1] - b[1])]);
    if (signature === this.signature) return;
    this.signature = signature;
    const slow = new Set(tiles);
    const blocked = new Set(blocks.map(([a, b]) => this.edgeKey(a, b)));
    this.edges = this.base.map((edges, from) => edges.filter(edge => !blocked.has(this.edgeKey(from, edge.to)))
      .map(edge => ({ to: edge.to, weight: slow.has(from) || slow.has(edge.to)
        ? Math.max(edge.weight, slowTicks) : edge.weight })));
    this.rows = [];
  }

  edgeKey(a: number, b: number): number {
    return Math.min(a, b) * this.size + Math.max(a, b);
  }

  weight(from: number, to: number): number {
    return this.edges[from].find(edge => edge.to === to)?.weight ?? Infinity;
  }

  distances(source: number): Float64Array {
    let row = this.rows[source];
    if (!row) {
      row = this.arrivals([[source, 0]]);
      this.rows[source] = row;
    }
    return row;
  }

  arrivals(seeds: [number, number][]): Float64Array {
    const distance = new Float64Array(this.size).fill(Infinity);
    const heap = new MinHeap();
    for (const [node, cost] of seeds) {
      if (cost >= distance[node]) continue;
      distance[node] = cost;
      heap.push(node, cost);
    }
    let item: [number, number] | null;
    while ((item = heap.pop()) !== null) {
      const [node, cost] = item;
      if (cost !== distance[node]) continue;
      for (const edge of this.edges[node]) {
        const next = cost + edge.weight;
        if (next >= distance[edge.to]) continue;
        distance[edge.to] = next;
        heap.push(edge.to, next);
      }
    }
    return distance;
  }

  warm(): void {
    for (let node = 0; node < this.size; node++) this.distances(node);
  }
}
