import { Graph } from "./graph.ts";
import type { Config } from "./policy.ts";
import type { ElfView, GoblinView, Loadout, LoadoutView, Road } from "./types.ts";

export function bisectedCargo(graph: Graph, dests: Record<string, number>, view: LoadoutView,
  config: Config["elf"]["loadout"]): Loadout {
  const distance = (a: number, b: number) => graph.distance(dests[a], dests[b]);
  const split = (gifts: number[], count: number): number[][] => {
    if (count <= 1 || gifts.length <= 1) return [gifts, ...Array.from({ length: count - 1 }, () => [])];
    let a = gifts[0], b = a, diameter = -Infinity;
    for (const x of gifts) for (const y of gifts) {
      const d = distance(x, y);
      if (d > diameter) { diameter = d; a = x; b = y; }
    }
    const left = Math.floor(count / 2);
    const sorted = [...gifts].sort((x, y) => (distance(x, a) - distance(x, b)) - (distance(y, a) - distance(y, b)) || x - y);
    const cut = Math.round(sorted.length * left / count);
    return [...split(sorted.slice(0, cut), left), ...split(sorted.slice(cut), count - left)];
  };
  const groups = split([...view.gift_ids].sort((a, b) => a - b), view.n_elves);
  return Object.fromEntries(groups.map((gifts, elf) => {
    const difficulty = new Map(gifts.map(gift => {
      const distances = gifts.filter(g => g !== gift).map(g => distance(gift, g));
      const nearest = distances.length ? Math.min(...distances) : 0;
      return [gift, nearest + config.remoteness * distances.reduce((s, d) => s + d, 0) / Math.max(1, distances.length)];
    }));
    return [elf, [...gifts].sort((a, b) => difficulty.get(b)! - difficulty.get(a)! || b - a)];
  }));
}

export function clearRoads(): number[] { return []; }

export function prefixRace(elfGraph: Graph, goblinGraph: Graph, dests: Record<string, number>,
  view: ElfView, config: Config["elf"]["elf_starts"]): number[] {
  const excluded = new Set([...Object.values(dests), ...view.goblin_starts]);
  const danger = Array.from({ length: elfGraph.n }, (_, u) =>
    Math.min(...view.goblin_starts.map(g => goblinGraph.distance(g, u))));
  const starts: number[] = [];
  for (let elf = 0; elf < view.n_elves; elf++) {
    let best = Infinity, chosen = view.default_starts[elf];
    for (let node = 0; node < elfGraph.n; node++) {
      if (excluded.has(node)) continue;
      const pending = new Set(view.carrying[elf] ?? []);
      let cursor = node, elapsed = 0, value = 0;
      for (let step = 0; step < config.depth && pending.size; step++) {
        let gift = -1, nearest = Infinity;
        for (const g of pending) {
          const distance = elfGraph.distance(cursor, dests[g]);
          if (distance < nearest) { gift = g; nearest = distance; }
        }
        cursor = dests[gift];
        elapsed += nearest;
        value += (elapsed - config.burst * Math.min(config.spacing, danger[cursor] - elapsed)) / (step + 1);
        pending.delete(gift);
      }
      value -= config.safety * danger[node];
      value += starts.reduce((sum, start) => sum + Math.max(0, config.spacing - elfGraph.distance(node, start)), 0);
      if (danger[node] <= 1) value += elfGraph.n;
      if (value < best) { best = value; chosen = node; }
    }
    starts.push(chosen);
  }
  return starts;
}

export function cumulativeCuts(graph: Graph, view: GoblinView, config: Config["goblin"]["goblin_setup"]): Road[] {
  const candidates = graph.roads.map(([a, b], id) => ({ a, b, id,
    rank: (config.traffic + graph.traffic[id]) / graph.weight(a, b) }));
  candidates.sort((a, b) => b.rank - a.rank || a.id - b.id);
  const shortlist = candidates.slice(0, Math.max(config.candidates, view.n_roadblocks));
  const blocked = new Set<number>();
  const result: Road[] = [];
  const usedNodes = new Set<number>();
  while (result.length < view.n_roadblocks) {
    let chosen: typeof candidates[number] | undefined, best = 0;
    for (const item of shortlist) {
      if (blocked.has(item.id)) continue;
      blocked.add(item.id);
      const alternative = graph.search(item.a, blocked, item.b).distance[item.b];
      blocked.delete(item.id);
      if (!Number.isFinite(alternative)) continue;
      const locality = usedNodes.has(item.a) || usedNodes.has(item.b) ? config.repeat : 1;
      const score = (alternative - graph.weight(item.a, item.b)) * item.rank * locality;
      if (score > best) { best = score; chosen = item; }
    }
    if (!chosen) break;
    blocked.add(chosen.id);
    usedNodes.add(chosen.a); usedNodes.add(chosen.b);
    result.push([chosen.a, chosen.b]);
  }
  return result;
}

export function coveringStarts(graph: Graph, count: number): number[] {
  const centers: number[] = [];
  const nearest = new Float64Array(graph.n).fill(Infinity);
  let center = 0, sum = Infinity;
  for (let node = 0; node < graph.n; node++) {
    const cost = graph.distances[node].reduce((s, d) => s + d, 0);
    if (cost < sum) { sum = cost; center = node; }
  }
  while (centers.length < count) {
    centers.push(center);
    for (let node = 0; node < graph.n; node++) nearest[node] = Math.min(nearest[node], graph.distance(center, node));
    let best = -Infinity;
    for (let candidate = 0; candidate < graph.n; candidate++) {
      let improvement = 0;
      for (let node = 0; node < graph.n; node++) {
        const revised = Math.min(nearest[node], graph.distance(candidate, node));
        improvement += nearest[node] * nearest[node] - revised * revised;
      }
      if (improvement > best) { best = improvement; center = candidate; }
    }
  }
  return centers;
}
