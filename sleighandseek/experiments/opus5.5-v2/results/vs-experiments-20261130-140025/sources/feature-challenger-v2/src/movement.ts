import type { Graph } from "./graph.ts";
import type { Config } from "./policy.ts";
import type { Goblin, Observation, Position } from "./types.ts";

export const endpoint = (unit: Position): number => unit.node ?? unit.transit!.to;
export const remaining = (unit: Position): number => unit.transit ? unit.transit.weight - unit.transit.progress : 0;

export interface Memory {
  history: Map<number, number[]>;
  targets: Map<number, number>;
  visits: Map<number, Map<number, number>>;
  previous?: Observation;
  empty: Set<number>;
}

export function observeEmpty(memory: Memory, obs: Observation): void {
  const previous = memory.previous;
  if (previous && obs.tick === previous.tick + 1) for (const elf of obs.elves) {
    const before = previous.elves.find(e => e.idx === elf.idx)!;
    const occupied = [before.node, elf.node].filter(n => n !== null);
    for (const goblin of obs.goblins) {
      const old = previous.goblins.find(g => g.idx === goblin.idx)!;
      if (old.destroy_timer || goblin.destroy_timer) continue;
      if ([old.node, goblin.node].some(n => n !== null && occupied.includes(n))) memory.empty.add(elf.idx);
    }
  }
  memory.previous = obs;
}

export function remember(memory: Memory, elf: Position): void {
  const node = endpoint(elf);
  const history = memory.history.get(elf.idx) ?? [];
  if (history.at(-1) === node) return;
  history.push(node);
  memory.history.set(elf.idx, history);
  const visits = memory.visits.get(elf.idx) ?? new Map<number, number>();
  visits.set(node, (visits.get(node) ?? 0) + 1);
  memory.visits.set(elf.idx, visits);
}

function arrival(graph: Graph, goblin: Goblin, node: number): number {
  return remaining(goblin) + goblin.destroy_timer + graph.distance(endpoint(goblin), node);
}

export function lossBudget(obs: Observation, elfGraph: Graph, goblinGraph: Graph,
  dests: Record<string, number>, memory: Memory, config: Config["elf"]["movement"], deadline: number): (number | null)[] {
  const danger = new Float64Array(elfGraph.n).fill(Infinity);
  for (const g of obs.goblins) for (let node = 0; node < elfGraph.n; node++)
    danger[node] = Math.min(danger[node], arrival(goblinGraph, g, node));
  return obs.my.map(unit => {
    if (unit.node === null || !unit.legal_targets.length) return null;
    const from = unit.node, gifts = obs.carrying?.[unit.idx] ?? [];
    if (!gifts.length) {
      const loaded = obs.elves.filter(e => (obs.carrying?.[e.idx]?.length ?? 0) > 0);
      return [...unit.legal_targets].sort((a, b) => {
        const value = (node: number) => Math.min(...loaded.map(e => goblinGraph.distance(node, endpoint(e))))
          - config.onward * danger[node];
        return value(b) - value(a) || a - b;
      })[0];
    }
    const history = memory.history.get(unit.idx) ?? [];
    const banned = new Set(elfGraph.adj[from].filter(e => !unit.legal_targets.includes(e.to)).map(e => e.id));
    const search = elfGraph.search(from, banned, -1, (u, edge) => {
      const elapsed = elfGraph.distance(from, u) + edge.weight;
      const margin = danger[edge.to] - elapsed;
      let cost = config.risk * Math.exp(-Math.max(0, margin) / config.reaction)
        * Math.exp(-elfGraph.distance(from, u) / config.horizon);
      if (u !== from) return cost;
      if (edge.to === history.at(-2)) cost += config.reversal;
      for (const g of obs.goblins) {
        if (g.destroy_timer > 0) continue;
        if (g.transit?.frm === edge.to && g.transit.to === from) cost += config.loss;
        else if (g.node === edge.to) cost += config.loss;
        else if (g.transit?.to === edge.to && Math.abs(remaining(g) - edge.weight) <= 1) cost += config.loss;
      }
      const escape = elfGraph.adj[edge.to].some(e => e.to !== from && danger[e.to] > edge.weight + e.weight);
      if (!escape && margin <= 0) cost += config.escape;
      return cost;
    });
    let best = Infinity, goal = -1;
    for (const gift of gifts) {
      const dest = dests[gift];
      if (elfGraph.distance(from, dest) > deadline - obs.tick) continue;
      let onward = Infinity;
      for (const other of gifts) if (other !== gift) onward = Math.min(onward, elfGraph.distance(dest, dests[other]));
      let cost = search.distance[dest] + config.onward * (Number.isFinite(onward) ? onward : 0);
      if (memory.targets.get(unit.idx) === gift) cost *= config.persistence;
      if (cost < best) { best = cost; goal = gift; }
    }
    if (goal >= 0) {
      memory.targets.set(unit.idx, goal);
      if (dests[goal] === from) return null;
      return search.first[dests[goal]];
    }
    return unit.legal_targets[0];
  });
}

interface Gate { elf: number; node: number; eta: number; probability: number; branch: number; }

export function gateSwarm(obs: Observation, elfGraph: Graph, goblinGraph: Graph,
  memory: Memory, config: Config["goblin"]["movement"], maxDwell: number): (number | null)[] {
  const active = obs.goblins.filter(g => g.destroy_timer === 0);
  const gates: Gate[] = [];
  const targets = obs.elves.filter(e => !memory.empty.has(e.idx));
  const containment = obs.elves.length <= config.containment_elves;
  for (const elf of targets) {
    const node = endpoint(elf), eta = remaining(elf);
    const history = memory.history.get(elf.idx) ?? [];
    const previous = elf.transit?.frm ?? history.at(-2);
    const visits = memory.visits.get(elf.idx) ?? new Map<number, number>();
    const search = elfGraph.search(node);
    const options: (Gate & { rank: number })[] = [];
    const hops = new Int32Array(elfGraph.n);
    for (const target of search.order) {
      const distance = search.distance[target];
      if (distance > config.horizon) break;
      const forward = previous === undefined || target === node ? 0
        : (elfGraph.distance(previous, target) - elfGraph.distance(previous, node)) / Math.max(1, distance);
      if (target !== node) hops[target] = hops[search.parent[target]] + 1;
      const probability = Math.exp(containment ? -distance / config.horizon : -hops[target] * config.decay) /
        (1 + config.visits * (visits.get(target) ?? 0) + Math.max(0, -forward) * config.forward);
      const fastest = Math.min(...active.map(g => remaining(g) + goblinGraph.distance(endpoint(g), target)));
      const rank = distance + Math.max(0, fastest - eta - distance) * config.lateness - probability * config.certainty;
      options.push({ elf: elf.idx, node: target, eta: eta + distance, probability, branch: search.first[target], rank });
    }
    options.sort((a, b) => a.rank - b.rank || a.node - b.node);
    gates.push({ elf: elf.idx, node, eta, probability: 1, branch: -1 });
    gates.push(...options.filter(g => g.node !== node).slice(0, config.beam));
  }
  const assignments = new Map<number, Gate>();
  const used: Gate[] = [];
  for (const elf of targets.slice(0, containment ? targets.length : 0)) {
    let nearest: Goblin | undefined, distance = Infinity;
    for (const goblin of active) {
      if (assignments.has(goblin.idx)) continue;
      const d = remaining(goblin) + goblinGraph.distance(endpoint(goblin), endpoint(elf));
      if (d < distance) { distance = d; nearest = goblin; }
    }
    if (nearest) {
      const task = gates.find(g => g.elf === elf.idx)!;
      assignments.set(nearest.idx, task); used.push(task);
    }
  }
  while (assignments.size < active.length) {
    let best = Infinity, choice: { goblin: Goblin; gate: Gate } | undefined;
    for (const goblin of active) {
      if (assignments.has(goblin.idx)) continue;
      for (const gate of gates) {
        const travel = remaining(goblin) + goblinGraph.distance(endpoint(goblin), gate.node);
        if (!containment && used.some(other => other.node === gate.node && other.elf === gate.elf)) continue;
        const crowd = used.reduce((sum, other) => sum + (other.elf === gate.elf
          ? 1 + (containment ? (other.branch === gate.branch ? 1 : 0)
            + Math.exp(-elfGraph.distance(other.node, gate.node) / config.crowd) : 0) : 0), 0);
        const cost = travel * config.travel + Math.max(0, travel - gate.eta) * config.lateness
          + Math.max(0, gate.eta - travel - maxDwell) * config.early
          - config.certainty * gate.probability + config.crowd * crowd;
        if (cost < best) { best = cost; choice = { goblin, gate }; }
      }
    }
    if (!choice) break;
    assignments.set(choice.goblin.idx, choice.gate); used.push(choice.gate);
  }
  return obs.my.map(unit => {
    if (unit.node === null || !unit.legal_targets.length) return null;
    const goblin = obs.goblins.find(g => g.idx === unit.idx)!;
    if (goblin.destroy_timer) return null;
    const from = unit.node;
    for (const elf of targets) {
      if (elf.transit?.to === from && unit.legal_targets.includes(elf.transit.frm)) return elf.transit.frm;
      if (elf.node !== null && unit.legal_targets.includes(elf.node) && goblinGraph.weight(from, elf.node) === 1) return elf.node;
    }
    const gate = assignments.get(unit.idx);
    if (!gate) return unit.legal_targets[0];
    if (gate.node === from && gate.eta > 0 && gate.eta <= maxDwell - goblin.dwell) return null;
    const target = gate.node === from ? endpoint(obs.elves.find(e => e.idx === gate.elf)!) : gate.node;
    let best = Infinity, chosen = unit.legal_targets[0];
    for (const next of unit.legal_targets) {
      const cost = goblinGraph.weight(from, next) + goblinGraph.distance(next, target);
      if (cost < best) { best = cost; chosen = next; }
    }
    return chosen;
  });
}
