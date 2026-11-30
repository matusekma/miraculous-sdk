import { Graph } from "./graph.ts";
import type { Loadout, Road } from "./types.ts";

export function giftRoutes(graph: Graph, gifts: number[], destinations: Record<string, number>, count: number): Loadout {
  const sorted = [...gifts].sort((a, b) => a - b);
  const groups: number[][] = Array.from({ length: count }, () => []);
  if (!sorted.length) return Object.fromEntries(groups.map((g, i) => [i, g]));
  const dist = (a: number, b: number) => graph.distance(destinations[a], destinations[b]);
  let center = sorted[0];
  let best = Infinity;
  for (const g of sorted) {
    const cost = sorted.reduce((sum, other) => sum + dist(g, other), 0);
    if (cost < best) { best = cost; center = g; }
  }
  let farthest = sorted[0];
  for (const g of sorted) if (dist(center, g) > dist(center, farthest)) farthest = g;
  const centers = [farthest];
  while (centers.length < count) {
    let next = sorted[0];
    let separation = -1;
    for (const g of sorted) {
      const score = Math.min(...centers.map(c => dist(g, c)));
      if (score > separation) { separation = score; next = g; }
    }
    centers.push(next);
  }
  for (let iteration = 0; iteration < 4; iteration++) {
    for (const group of groups) group.length = 0;
    const regret = (g: number) => {
      const costs = centers.map(c => dist(g, c)).sort((a, b) => a - b);
      return (costs[1] ?? costs[0]) - costs[0];
    };
    const order = [...sorted].sort((a, b) => regret(b) - regret(a) || a - b);
    for (const g of order) {
      let owner = 0;
      let cost = Infinity;
      for (let i = 0; i < count; i++) {
        const size = groups[i].length;
        const score = dist(g, centers[i]) * (1 + 0.3 * size * count / sorted.length)
          + Math.max(0, size - sorted.length / count) * 3;
        if (score < cost) { cost = score; owner = i; }
      }
      groups[owner].push(g);
    }
    for (let i = 0; i < count; i++) {
      let cost = Infinity;
      for (const g of groups[i]) {
        const sum = groups[i].reduce((s, other) => s + dist(g, other), 0);
        if (sum < cost) { cost = sum; centers[i] = g; }
      }
    }
  }
  const routes: Loadout = {};
  for (let i = 0; i < count; i++) {
    const remaining = new Set(groups[i].sort((a, b) => a - b));
    const route: number[] = [];
    let cursor = centers[i];
    while (remaining.size) {
      let next = -1;
      let cost = Infinity;
      for (const g of remaining) {
        if (dist(cursor, g) < cost) { cost = dist(cursor, g); next = g; }
      }
      route.push(next);
      remaining.delete(next);
      cursor = next;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let a = 1; a + 1 < route.length; a++) {
        for (let b = a + 1; b < route.length; b++) {
          const old = dist(route[a - 1], route[a]) + (b + 1 < route.length ? dist(route[b], route[b + 1]) : 0);
          const revised = dist(route[a - 1], route[b]) + (b + 1 < route.length ? dist(route[a], route[b + 1]) : 0);
          if (revised < old) route.splice(a, b - a + 1, ...route.slice(a, b + 1).reverse());
        }
      }
    }
    routes[i] = route;
  }
  return routes;
}

export function protectedSpine(graph: Graph, routes: Loadout, destinations: Record<string, number>): Set<number> {
  const protectedNodes = new Set<number>(Object.values(destinations));
  for (const route of Object.values(routes)) {
    for (let i = 1; i < route.length; i++) {
      for (const node of graph.path(destinations[route[i - 1]], destinations[route[i]])) protectedNodes.add(node);
    }
  }
  return protectedNodes;
}

export function slowTiles(graph: Graph, routes: Loadout, destinations: Record<string, number>, limit: number, slow: number): number[] {
  const protectedNodes = protectedSpine(graph, routes, destinations);
  if (!protectedNodes.size) return [];
  const scores: { node: number; score: number }[] = [];
  for (let node = 0; node < graph.n; node++) {
    if (protectedNodes.has(node)) continue;
    let distance = Infinity;
    for (const p of protectedNodes) distance = Math.min(distance, graph.distance(node, p));
    const increase = graph.adj[node].reduce((sum, e) => sum + Math.max(0, slow - e.weight), 0);
    const entrances = graph.adj[node].filter(e => protectedNodes.has(e.to)).length;
    const score = increase * (0.15 + graph.centrality[node]) * (1 + entrances) / (1 + distance / 5);
    if (score > 0) scores.push({ node, score });
  }
  scores.sort((a, b) => b.score - a.score || a.node - b.node);
  const tiles: number[] = [];
  const slowedEdges = new Set<number>();
  while (tiles.length < limit && scores.length) {
    let bestIndex = -1;
    let bestScore = 0;
    for (let i = 0; i < scores.length; i++) {
      const item = scores[i];
      const edges = graph.adj[item.node];
      const fresh = edges.filter(e => !slowedEdges.has(e.id) && e.weight < slow).length;
      const score = item.score * fresh / edges.length;
      if (score > bestScore) { bestIndex = i; bestScore = score; }
    }
    if (bestIndex < 0) break;
    const [{ node }] = scores.splice(bestIndex, 1);
    tiles.push(node);
    for (const edge of graph.adj[node]) slowedEdges.add(edge.id);
  }
  return tiles;
}

export function roadblocks(graph: Graph, limit: number): Road[] {
  const candidates = graph.roads.map(([a, b], id) => ({ a, b, id,
    score: (0.1 + graph.traffic[id]) / Math.sqrt(graph.weight(a, b)) }));
  candidates.sort((a, b) => b.score - a.score || a.id - b.id);
  const shortlist = candidates.slice(0, Math.max(80, limit * 12));
  const blocked = new Set<number>();
  for (const item of shortlist) {
    blocked.add(item.id);
    const alternate = graph.search(item.a, blocked, item.b).distance[item.b];
    blocked.delete(item.id);
    item.score = Number.isFinite(alternate)
      ? (alternate - graph.weight(item.a, item.b)) * (0.2 + graph.traffic[item.id]) : -1;
  }
  shortlist.sort((a, b) => b.score - a.score || a.id - b.id);
  const result: Road[] = [];
  for (const item of shortlist) {
    if (result.length >= limit) break;
    if (item.score <= 0) continue;
    blocked.add(item.id);
    const alternate = graph.search(item.a, blocked, item.b).distance[item.b];
    if (Number.isFinite(alternate)) result.push([item.a, item.b]);
    else blocked.delete(item.id);
  }
  return result;
}

export function shortcutRoadblocks(graph: Graph, limit: number): Road[] {
  const candidates = graph.roads.map(([a, b], id) => ({ a, b, id,
    score: (0.1 + graph.traffic[id]) / graph.weight(a, b) }))
    .sort((a, b) => b.score - a.score || a.id - b.id).slice(0, Math.max(80, limit * 6));
  const blocked = new Set<number>();
  const result: Road[] = [];
  while (result.length < limit && candidates.length) {
    for (const item of candidates) {
      blocked.add(item.id);
      const alternate = graph.search(item.a, blocked, item.b).distance[item.b];
      blocked.delete(item.id);
      const weight = graph.weight(item.a, item.b);
      item.score = Number.isFinite(alternate)
        ? (alternate - weight) * (0.15 + graph.traffic[item.id]) / Math.sqrt(weight) : -1;
    }
    candidates.sort((a, b) => b.score - a.score || a.id - b.id);
    const next = candidates.shift()!;
    if (next.score <= 0) break;
    blocked.add(next.id);
    result.push([next.a, next.b]);
  }
  return result;
}

export function coverageStarts(graph: Graph, count: number): number[] {
  const centers: number[] = [];
  let first = 0;
  let best = Infinity;
  for (let u = 0; u < graph.n; u++) {
    const sum = graph.distances[u].reduce((a, b) => a + b, 0);
    if (sum < best) { best = sum; first = u; }
  }
  centers.push(first);
  const nearest = new Float64Array(graph.n).fill(Infinity);
  while (centers.length < count) {
    const last = centers[centers.length - 1];
    let next = 0;
    let score = -1;
    for (let u = 0; u < graph.n; u++) {
      nearest[u] = Math.min(nearest[u], graph.distance(u, last));
      const value = nearest[u] * (0.85 + 0.15 * graph.centrality[u]);
      if (value > score) { score = value; next = u; }
    }
    centers.push(next);
  }
  for (let iteration = 0; iteration < 2; iteration++) {
    const cells: number[][] = centers.map(() => []);
    for (let u = 0; u < graph.n; u++) {
      let owner = 0;
      for (let i = 1; i < count; i++) {
        if (graph.distance(u, centers[i]) < graph.distance(u, centers[owner])) owner = i;
      }
      cells[owner].push(u);
    }
    for (let i = 0; i < count; i++) {
      let bestCost = Infinity;
      for (const u of cells[i]) {
        const cost = cells[i].reduce((sum, v) => sum + graph.distance(u, v) ** 2, 0)
          * (1 - 0.05 * graph.centrality[u]);
        if (cost < bestCost) { bestCost = cost; centers[i] = u; }
      }
    }
  }
  return centers;
}
