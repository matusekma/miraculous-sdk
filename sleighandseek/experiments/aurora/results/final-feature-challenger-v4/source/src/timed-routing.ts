import { Graph, Heap } from "./graph.ts";
import type { StrategyConfig } from "./policy.ts";
import type { Goblin } from "./types.ts";

export function countBits(mask: number): number {
  mask -= (mask >>> 1) & 0x55555555;
  mask = (mask & 0x33333333) + ((mask >>> 2) & 0x33333333);
  return Math.imul((mask + (mask >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

export function goblinETA(graph: Graph, goblin: Goblin, node: number): number {
  const source = goblin.node ?? goblin.transit!.to;
  const travel = goblin.transit ? goblin.transit.weight - goblin.transit.progress : 0;
  return travel + goblin.destroy_timer + graph.distance(source, node) - (node === source ? 0 : 1);
}

export function certainFirstCatches(source: number, next: number, goblins: Goblin[], weight: number): number {
  let count = 0;
  for (const g of goblins) {
    if (g.destroy_timer) continue;
    const transit = g.transit, remaining = transit ? transit.weight - transit.progress : 0;
    if (g.node === source || (transit?.to === source && remaining === 1)
      || (transit?.frm === next && transit.to === source)
      || (transit?.to === next && remaining === weight)) count++;
  }
  return count;
}

export interface TimedRoutes {
  cost: Float64Array;
  time: Float64Array;
  mask: Int32Array;
  first: Int32Array;
  expansions: number;
}

export function timedRoutes(graph: Graph, hunter: Graph, goblins: Goblin[], source: number, legal: Set<number>,
  back: number, reversal: number, config: StrategyConfig["elf"]["routing"], limit: number): TimedRoutes {
  const cost = new Float64Array(graph.n).fill(Infinity), time = new Float64Array(graph.n);
  const mask = new Int32Array(graph.n), first = new Int32Array(graph.n).fill(-1);
  const fields = goblins.map(g => Float64Array.from({ length: graph.n }, (_, node) => goblinETA(hunter, g, node)));
  const threat = (node: number, elapsed: number, immediate: boolean): number => {
    const horizon = immediate ? elapsed : elapsed - Math.max(0, elapsed - config.horizon) * config.slack;
    let result = 0;
    for (let i = 0; i < fields.length; i++) if (fields[i][node] <= horizon) result |= 1 << i;
    return result;
  };
  mask[source] = threat(source, 0, true);
  cost[source] = countBits(mask[source]) * config.catch;
  const heap = new Heap(); heap.push(source, cost[source]);
  const settled = new Uint8Array(graph.n);
  let expansions = 0;
  while (heap.items.length && expansions < limit) {
    const item = heap.pop(), u = item.node;
    if (item.cost !== cost[u] || settled[u]) continue;
    settled[u] = 1; expansions++;
    for (const edge of graph.adj[u]) {
      if (settled[edge.to] || (u === source && !legal.has(edge.to))) continue;
      const elapsed = time[u] + edge.weight;
      let nextMask = mask[u] | threat(edge.to, elapsed, u === source);
      if (u === source) for (let i = 0; i < goblins.length; i++) {
        const g = goblins[i];
        if (g.destroy_timer) continue;
        if ((g.transit?.frm === edge.to && g.transit.to === source)
          || fields[i][source] <= 0) nextMask |= 1 << i;
      }
      const penalty = item.cost - time[u] - countBits(mask[u]) * config.catch
        + (u === source && edge.to === back ? reversal : 0);
      const value = elapsed + countBits(nextMask) * config.catch + penalty;
      if (value >= cost[edge.to]) continue;
      cost[edge.to] = value; time[edge.to] = elapsed; mask[edge.to] = nextMask;
      first[edge.to] = u === source ? edge.to : first[u]; heap.push(edge.to, value);
    }
  }
  for (let node = 0; node < graph.n; node++) if (!settled[node]) cost[node] = Infinity;
  return { cost, time, mask, first, expansions };
}
