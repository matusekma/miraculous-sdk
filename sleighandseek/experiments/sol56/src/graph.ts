import type { Edge } from "./types.ts";

class MinHeap {
  private readonly nodes: number[] = [];
  private readonly costs: number[] = [];

  get length(): number {
    return this.nodes.length;
  }

  push(node: number, cost: number): void {
    let index = this.nodes.length;
    this.nodes.push(node);
    this.costs.push(cost);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.before(index, parent)) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): [number, number] {
    const node = this.nodes[0]!;
    const cost = this.costs[0]!;
    const lastNode = this.nodes.pop()!;
    const lastCost = this.costs.pop()!;
    if (this.nodes.length > 0) {
      this.nodes[0] = lastNode;
      this.costs[0] = lastCost;
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        let best = index;
        if (left < this.nodes.length && this.before(left, best)) best = left;
        if (right < this.nodes.length && this.before(right, best)) best = right;
        if (best === index) break;
        this.swap(index, best);
        index = best;
      }
    }
    return [node, cost];
  }

  private before(left: number, right: number): boolean {
    const costDifference = this.costs[left]! - this.costs[right]!;
    return costDifference < 0 || (costDifference === 0 && this.nodes[left]! < this.nodes[right]!);
  }

  private swap(left: number, right: number): void {
    [this.nodes[left], this.nodes[right]] = [this.nodes[right]!, this.nodes[left]!];
    [this.costs[left], this.costs[right]] = [this.costs[right]!, this.costs[left]!];
  }
}

export interface RouteTable {
  distances: Float64Array;
  nextHops: Int32Array;
}

export class GraphRouter {
  readonly adjacency: Edge[][];
  readonly nodeCount: number;
  private readonly distances: Float64Array;
  private readonly nextHops: Int32Array;

  constructor(graph: Record<string, Record<string, number>>, nodeCount: number) {
    this.nodeCount = nodeCount;
    this.adjacency = Array.from({ length: nodeCount }, (_, node) =>
      Object.entries(graph[String(node)] ?? {})
        .map(([to, weight]) => ({ to: Number(to), weight }))
        .sort((left, right) => left.to - right.to),
    );
    this.distances = new Float64Array(nodeCount * nodeCount);
    this.nextHops = new Int32Array(nodeCount * nodeCount);
    this.precomputeStaticRoutes();
  }

  distance(from: number, to: number): number {
    return this.distances[from * this.nodeCount + to] ?? Number.POSITIVE_INFINITY;
  }

  nextHop(from: number, to: number): number {
    return this.nextHops[from * this.nodeCount + to] ?? -1;
  }

  edgeWeight(from: number, to: number): number {
    return this.adjacency[from]?.find((edge) => edge.to === to)?.weight ?? Number.POSITIVE_INFINITY;
  }

  routesTo(
    target: number,
    blockedRoads: ReadonlySet<string>,
    slowTiles: ReadonlySet<number>,
    slowTicks: number,
  ): RouteTable {
    const distances = new Float64Array(this.nodeCount);
    distances.fill(Number.POSITIVE_INFINITY);
    const nextHops = new Int32Array(this.nodeCount);
    nextHops.fill(-1);
    const heap = new MinHeap();
    distances[target] = 0;
    nextHops[target] = target;
    heap.push(target, 0);

    while (heap.length > 0) {
      const [node, cost] = heap.pop();
      if (cost !== distances[node]) continue;
      for (const edge of this.adjacency[node]!) {
        if (blockedRoads.has(roadKey(node, edge.to))) continue;
        const weight = slowTiles.has(node) || slowTiles.has(edge.to)
          ? Math.max(edge.weight, slowTicks)
          : edge.weight;
        const candidateCost = cost + weight;
        const candidateHop = node;
        if (
          candidateCost < distances[edge.to]! ||
          (candidateCost === distances[edge.to] && candidateHop < nextHops[edge.to]!)
        ) {
          distances[edge.to] = candidateCost;
          nextHops[edge.to] = candidateHop;
          heap.push(edge.to, candidateCost);
        }
      }
    }
    return { distances, nextHops };
  }

  private precomputeStaticRoutes(): void {
    const size = this.nodeCount;
    this.distances.fill(Number.POSITIVE_INFINITY);
    this.nextHops.fill(-1);
    for (let source = 0; source < size; source += 1) {
      const offset = source * size;
      const heap = new MinHeap();
      this.distances[offset + source] = 0;
      this.nextHops[offset + source] = source;
      heap.push(source, 0);

      while (heap.length > 0) {
        const [node, cost] = heap.pop();
        if (cost !== this.distances[offset + node]) continue;
        const firstHop = this.nextHops[offset + node]!;
        for (const edge of this.adjacency[node]!) {
          const candidateCost = cost + edge.weight;
          const candidateHop = node === source ? edge.to : firstHop;
          const index = offset + edge.to;
          if (
            candidateCost < this.distances[index]! ||
            (candidateCost === this.distances[index] && candidateHop < this.nextHops[index]!)
          ) {
            this.distances[index] = candidateCost;
            this.nextHops[index] = candidateHop;
            heap.push(edge.to, candidateCost);
          }
        }
      }
    }
  }
}

export function roadKey(left: number, right: number): string {
  return left < right ? String(left) + ":" + String(right) : String(right) + ":" + String(left);
}
