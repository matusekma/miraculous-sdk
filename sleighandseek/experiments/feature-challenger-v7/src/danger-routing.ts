import { PublicDanger } from "./danger.ts";
import { Graph, Heap } from "./graph.ts";
import { countBits } from "./timed-routing.ts";
import type { StrategyConfig } from "./policy.ts";
import type { Goblin } from "./types.ts";

export interface DangerRoutes {
  cost: Float64Array;
  time: Float64Array;
  mask: Int32Array;
  first: Int32Array;
  expansions: number;
}

export function dangerRoutes(graph: Graph, hunter: Graph, goblins: Goblin[], previous: ReadonlyMap<number, number>,
  source: number, goals: number[], legal: Set<number>, back: number, reversal: number,
  config: StrategyConfig["elf"]["routing"], limit: number): DangerRoutes {
  const cost = new Float64Array(graph.n).fill(Infinity), time = new Float64Array(graph.n);
  const mask = new Int32Array(graph.n), first = new Int32Array(graph.n).fill(-1);
  const fields = goblins.map(goblin => new PublicDanger(graph, hunter, [goblin], previous));
  const heuristic = new Float64Array(graph.n).fill(Infinity);
  const remainingGoals = new Set(goals);
  for (let node = 0; node < graph.n; node++) for (const goal of remainingGoals)
    heuristic[node] = Math.min(heuristic[node], graph.distance(node, goal));
  const threatMask = (node: number, elapsed: number, immediate: boolean): number => {
    const horizon = immediate ? elapsed : elapsed - Math.max(0, elapsed - config.horizon) * config.slack;
    let result = 0;
    for (let i = 0; i < fields.length; i++) if (fields[i].observed[node] <= horizon) result |= 1 << i;
    return result;
  };
  mask[source] = threatMask(source, 0, true);
  cost[source] = countBits(mask[source]) * config.catch;
  const reversalCost = new Float64Array(graph.n);
  const projectionCost = new Float64Array(graph.n);
  const heap = new Heap();
  heap.push(source, cost[source] + heuristic[source], cost[source]);
  const settled = new Uint8Array(graph.n);
  let expansions = 0;
  while (heap.items.length && expansions < limit && remainingGoals.size) {
    const item = heap.pop(), u = item.node;
    if (item.cost !== cost[u] || settled[u]) continue;
    settled[u] = 1;
    expansions++;
    remainingGoals.delete(u);
    for (const edge of graph.adj[u]) {
      if (settled[edge.to] || (u === source && !legal.has(edge.to))) continue;
      const elapsed = time[u] + edge.weight;
      let nextMask = mask[u] | threatMask(edge.to, elapsed, u === source);
      if (u === source) for (let i = 0; i < fields.length; i++)
        if (fields[i].oppositeRoadCost(source, edge, 1) > 0) nextMask |= 1 << i;
      const nextReversal = reversalCost[u] + (u === source && edge.to === back ? reversal : 0);
      const nextProjection = projectionCost[u] + fields.reduce((sum, field) =>
        sum + (field.projected[edge.to] <= elapsed ? config.projection : 0), 0);
      const value = elapsed + countBits(nextMask) * config.catch + nextReversal + nextProjection;
      if (value >= cost[edge.to]) continue;
      cost[edge.to] = value;
      time[edge.to] = elapsed;
      mask[edge.to] = nextMask;
      reversalCost[edge.to] = nextReversal;
      projectionCost[edge.to] = nextProjection;
      first[edge.to] = u === source ? edge.to : first[u];
      heap.push(edge.to, value + heuristic[edge.to], value);
    }
  }
  for (let node = 0; node < graph.n; node++) if (!settled[node]) cost[node] = Infinity;
  return { cost, time, mask, first, expansions };
}
