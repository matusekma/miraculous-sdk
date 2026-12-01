import { Graph } from "./graph.ts";
import type { Loadout, Road } from "./types.ts";

export interface DecoyConfig {
  min_elves: number;
  max_fraction: number;
  cargo_floor: number;
  branching: number;
  branching_cap: number;
  spread: number;
}

export function decoyCount(graph: Graph, gifts: number[], destinations: Record<string, number>,
  nElves: number, tMax: number, config: DecoyConfig): number {
  const capacity = Math.min(nElves - 1, Math.floor(nElves * config.max_fraction));
  if (nElves < config.min_elves || capacity < 1) return 0;
  if (gifts.length / Math.max(1, nElves - capacity) < config.cargo_floor) return 0;
  const averageBranching = graph.adj.reduce((sum, edges) => sum + edges.length, 0) / Math.max(1, graph.n);
  let totalNearest = 0;
  for (const gift of gifts) {
    let nearest = Infinity;
    for (const other of gifts) if (other !== gift)
      nearest = Math.min(nearest, graph.distance(destinations[gift], destinations[other]));
    if (Number.isFinite(nearest)) totalNearest += nearest;
  }
  const destinationSpread = totalNearest / Math.max(1, gifts.length * tMax);
  return averageBranching >= config.branching && averageBranching <= config.branching_cap
    && destinationSpread >= config.spread ? capacity : 0;
}

export function insertionRoutes(graph: Graph, gifts: number[], destinations: Record<string, number>, count: number, balance: number): Loadout {
  const remaining = [...gifts].sort((a, b) => a - b);
  const distance = (a: number, b: number) => graph.distance(destinations[a], destinations[b]);
  const routes: number[][] = Array.from({ length: count }, () => []);
  const lengths = Array<number>(count).fill(0);
  const seeds: number[] = [];
  for (let i = 0; i < count && remaining.length; i++) {
    let index = 0, farthest = -1;
    for (let j = 0; j < remaining.length; j++) {
      const separation = seeds.length ? Math.min(...seeds.map(s => distance(s, remaining[j])))
        : remaining.reduce((sum, g) => sum + distance(g, remaining[j]), 0);
      if (separation > farthest) { farthest = separation; index = j; }
    }
    const [gift] = remaining.splice(index, 1);
    seeds.push(gift);
    routes[i].push(gift);
  }
  remaining.sort((a, b) => Math.min(...seeds.map(s => distance(a, s))) - Math.min(...seeds.map(s => distance(b, s))) || a - b);
  for (const gift of remaining) {
    let owner = 0, slot = 0, increment = 0, best = Infinity;
    for (let i = 0; i < count; i++) {
      const route = routes[i];
      for (let k = 0; k <= route.length; k++) {
        const extra = (k ? distance(route[k - 1], gift) : 0)
          + (k < route.length ? distance(gift, route[k]) : 0)
          - (k && k < route.length ? distance(route[k - 1], route[k]) : 0);
        const cost = extra + balance * lengths[i] / Math.max(1, gifts.length / count)
          + balance * Math.max(0, route.length - gifts.length / count) * 2;
        if (cost < best) { best = cost; owner = i; slot = k; increment = extra; }
      }
    }
    routes[owner].splice(slot, 0, gift);
    lengths[owner] += increment;
  }
  for (const route of routes) for (let pass = 0; pass < 3; pass++) {
    for (let a = 0; a + 1 < route.length; a++) for (let b = a + 1; b < route.length; b++) {
      const old = (a ? distance(route[a - 1], route[a]) : 0) + (b + 1 < route.length ? distance(route[b], route[b + 1]) : 0);
      const fresh = (a ? distance(route[a - 1], route[b]) : 0) + (b + 1 < route.length ? distance(route[a], route[b + 1]) : 0);
      if (fresh < old) route.splice(a, b - a + 1, ...route.slice(a, b + 1).reverse());
    }
  }
  return Object.fromEntries(routes.map((route, i) => [i, route]));
}

export function detourBlocks(graph: Graph, count: number, shortlist: number): Road[] {
  const candidates = graph.roads.map(([u, v], id) => ({ u, v, id,
    value: (0.15 + graph.traffic[id]) / graph.weight(u, v) }));
  candidates.sort((a, b) => b.value - a.value || a.id - b.id);
  const pool = candidates.slice(0, shortlist), blocked = new Set<number>(), result: Road[] = [];
  while (result.length < count && pool.length) {
    let selected = -1, best = 0;
    for (let i = 0; i < pool.length; i++) {
      const edge = pool[i];
      blocked.add(edge.id);
      const alternate = graph.dijkstra(edge.u, blocked, edge.v).distance[edge.v];
      blocked.delete(edge.id);
      const score = Number.isFinite(alternate)
        ? Math.min(60, alternate - graph.weight(edge.u, edge.v)) * (0.25 + graph.traffic[edge.id]) : -1;
      if (score > best) { best = score; selected = i; }
    }
    if (selected < 0) break;
    const [edge] = pool.splice(selected, 1);
    blocked.add(edge.id);
    result.push([edge.u, edge.v]);
  }
  return result;
}

export function coverage(graph: Graph, count: number): number[] {
  const centers: number[] = [];
  const nearest = new Float64Array(graph.n).fill(Infinity);
  for (let i = 0; i < count; i++) {
    let choice = 0, best = -Infinity;
    for (let node = 0; node < graph.n; node++) {
      const value = i === 0 ? -graph.distances[node].reduce((a, b) => a + b, 0)
        : nearest[node] * (0.8 + 0.2 * graph.centrality[node]);
      if (value > best) { choice = node; best = value; }
    }
    centers.push(choice);
    for (let node = 0; node < graph.n; node++) nearest[node] = Math.min(nearest[node], graph.distance(node, choice));
  }
  for (let pass = 0; pass < 2; pass++) {
    const cells: number[][] = centers.map(() => []);
    for (let node = 0; node < graph.n; node++) {
      let owner = 0;
      for (let i = 1; i < centers.length; i++) if (graph.distance(node, centers[i]) < graph.distance(node, centers[owner])) owner = i;
      cells[owner].push(node);
    }
    for (let i = 0; i < centers.length; i++) {
      let best = Infinity;
      for (const candidate of cells[i]) {
        let cost = 0;
        for (const node of cells[i]) cost += graph.distance(candidate, node) ** 2;
        if (cost < best) { best = cost; centers[i] = candidate; }
      }
    }
  }
  return centers;
}
