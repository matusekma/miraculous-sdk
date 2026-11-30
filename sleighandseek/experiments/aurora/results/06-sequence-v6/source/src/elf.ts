import { Graph } from "./graph.ts";
import { continuationCost } from "./planning.ts";
import { timedRoutes, goblinETA, certainFirstCatches } from "./timed-routing.ts";
import type { Edge } from "./graph.ts";
import type { ElfMode, StrategyConfig } from "./policy.ts";
import type { Goblin, Observation, Position, Unit } from "./types.ts";

export const endpoint = (unit: Position): number => unit.node ?? unit.transit!.to;
export const remaining = (unit: Position): number => unit.transit ? unit.transit.weight - unit.transit.progress : 0;

interface Memory { nodes: number[]; cargo: number; lastProgress: number; target: number; }
export interface ElfSignals { cargo: number; danger: number; remaining: number; nearest: number; stalled: number; detour: number; slow: number; aggression: number; }
export function elfMode(signals: ElfSignals, config: StrategyConfig["elf"]["movement"]): ElfMode {
  if (!signals.cargo) return "decoy";
  if (signals.remaining <= Math.max(config.endgame, signals.nearest * 1.8)) return "sprint";
  if (signals.stalled >= config.stalled) return "recover";
  if (signals.danger <= config.threat + Math.min(4, signals.slow / 3)
    + (signals.cargo >= config.heavy ? 2 : 0) + signals.aggression * 3
    || (signals.detour > 1.4 && signals.danger < config.threat * 2)) return "evade";
  return "cruise";
}

export class ElfController {
  graph: Graph;
  hunter: Graph;
  destinations: Record<string, number>;
  config: StrategyConfig["elf"];
  tMax: number;
  memory = new Map<number, Memory>();
  modes = new Map<number, ElfMode>();
  opponentPrevious = new Map<number, number>();
  aggression = 0;
  expansions = 0;
  truncated = 0;
  constructor(graph: Graph, hunter: Graph, destinations: Record<string, number>, tMax: number, config: StrategyConfig["elf"]) {
    this.graph = graph; this.hunter = hunter; this.destinations = destinations; this.tMax = tMax; this.config = config;
  }
  arrival(goblin: Goblin, node: number): number {
    return goblinETA(this.hunter, goblin, node);
  }
  crossing(from: number, edge: Edge, goblins: Goblin[]): number {
    let risk = 0;
    for (const goblin of goblins) {
      if (goblin.destroy_timer > 0) continue;
      if (goblin.node === edge.to) risk += this.config.movement.loss * 0.6;
      const transit = goblin.transit;
      if (!transit) continue;
      if (transit.frm === edge.to && transit.to === from) risk += this.config.movement.loss;
      if (transit.to === edge.to) {
        const gap = Math.abs(remaining(goblin) - edge.weight);
        if (gap <= 1) risk += this.config.movement.loss * 0.6;
        else if (gap <= 3) risk += 25;
      }
      if (transit.to === from && remaining(goblin) <= 1) risk += 30;
    }
    return risk;
  }
  observe(obs: Observation): void {
    let approaches = 0, changed = 0;
    for (const goblin of obs.goblins) {
      const node = endpoint(goblin), previous = this.opponentPrevious.get(goblin.idx);
      if (previous !== undefined && previous !== node && !goblin.destroy_timer) {
        const oldDistance = Math.min(...obs.elves.map(e => this.hunter.distance(previous, endpoint(e))));
        const newDistance = Math.min(...obs.elves.map(e => this.hunter.distance(node, endpoint(e))));
        approaches += newDistance < oldDistance ? 1 : 0;
        changed++;
      }
      this.opponentPrevious.set(goblin.idx, node);
    }
    if (changed) this.aggression = 0.85 * this.aggression + 0.15 * approaches / changed;
  }
  decoy(unit: Unit, obs: Observation, danger: Float64Array): number | null {
    const loaded = obs.elves.filter(e => e.idx !== unit.idx && (obs.carrying?.[e.idx]?.length ?? 0) > 0);
    let best = -Infinity, choice: number | null = null;
    for (const next of unit.legal_targets) {
      const separation = loaded.length ? Math.min(...loaded.map(e => this.hunter.distance(endpoint(e), next))) : 0;
      const score = separation - Math.min(30, danger[next]) * 0.3;
      if (score > best) { best = score; choice = next; }
    }
    return choice;
  }
  moves(obs: Observation): (number | null)[] {
    this.observe(obs);
    this.expansions = 0;
    const danger = new Float64Array(this.graph.n).fill(Infinity);
    for (const goblin of obs.goblins) {
      const distances = this.hunter.distances[endpoint(goblin)];
      const delay = remaining(goblin) + goblin.destroy_timer;
      for (let node = 0; node < this.graph.n; node++) danger[node] = Math.min(danger[node], delay + distances[node]
        - (this.config.movement.policy === "catch-budget" && node !== endpoint(goblin) ? 1 : 0));
    }
    return obs.my.map(unit => {
      if (unit.node === null || !unit.legal_targets.length) return null;
      const from = unit.node, gifts = obs.carrying?.[unit.idx] ?? [];
      const memory = this.memory.get(unit.idx) ?? { nodes: [], cargo: gifts.length, lastProgress: obs.tick, target: -1 };
      if (memory.cargo !== gifts.length) { memory.cargo = gifts.length; memory.lastProgress = obs.tick; }
      if (memory.nodes.at(-1) !== from) {
        memory.nodes.push(from);
        if (memory.nodes.length > 10) memory.nodes.shift();
      }
      this.memory.set(unit.idx, memory);
      if (!gifts.length) { this.modes.set(unit.idx, "decoy"); return this.decoy(unit, obs, danger); }
      const candidates = gifts.map(gift => {
        const node = this.destinations[gift], distance = this.graph.distance(from, node);
        let onward = Infinity;
        for (const other of gifts) if (other !== gift) onward = Math.min(onward, this.graph.distance(node, this.destinations[other]));
        const rank = distance + (Number.isFinite(onward) ? 0.12 * onward : 0)
          - (gift === memory.target ? 1.5 : 0);
        return { gift, node, distance, onward: Number.isFinite(onward) ? onward : 0, rank };
      }).sort((a, b) => a.rank - b.rank || a.gift - b.gift);
      const nearest = candidates[0];
      const slow = Math.min(...unit.legal_targets.map(next => this.graph.weight(from, next)));
      const mode = elfMode({ cargo: gifts.length, danger: danger[from], remaining: this.tMax - obs.tick,
        nearest: nearest.distance, stalled: obs.tick - memory.lastProgress,
        detour: nearest.distance / Math.max(1, this.hunter.distance(from, nearest.node)), slow, aggression: this.aggression }, this.config.movement);
      this.modes.set(unit.idx, mode);
      const parameters = this.config[mode as Exclude<ElfMode, "decoy">];
      const legal = new Set(unit.legal_targets), sourceDistance = this.graph.distances[from];
      if (this.config.movement.policy === "catch-budget") {
        const routes = timedRoutes(this.graph, this.hunter, obs.goblins, from, legal,
          memory.nodes.at(-2) ?? -1, parameters.reversal, this.config.routing, this.config.movement.expansions);
        this.expansions += routes.expansions;
        let best = Infinity, choice: number | null = null, target = memory.target;
        for (const candidate of candidates) {
          if (routes.time[candidate.node] > this.tMax - obs.tick || !Number.isFinite(routes.cost[candidate.node])) continue;
          const first = routes.first[candidate.node];
          if (!legal.has(first)) continue;
          const losses = certainFirstCatches(from, first, obs.goblins, this.graph.weight(from, first));
          if (this.config.routing.policy === "finite-loss-breakthrough" && gifts.indexOf(candidate.gift) < losses) continue;
          let escapes = 0;
          for (let node = 0; node < this.graph.n && escapes < this.config.routing.escape; node++) {
            const arrival = routes.time[candidate.node] + this.graph.distance(candidate.node, node);
            if (arrival < danger[node]) escapes++;
          }
          const score = routes.cost[candidate.node] + (this.config.routing.escape - escapes) * this.config.routing.trap
            + (mode === "sprint" ? 0 : continuationCost(candidate.node, candidates.map(c => c.node), this.graph.distances))
            - (candidate.gift === memory.target ? 1.5 : 0);
          if (score < best && legal.has(routes.first[candidate.node])) {
            best = score; choice = routes.first[candidate.node]; target = candidate.gift;
          }
        }
        if (choice !== null) { memory.target = target; return choice; }
        this.truncated++;
      }
      const penalty = (u: number, edge: Edge): number => {
        const elapsed = sourceDistance[u] + edge.weight;
        const gap = danger[edge.to] - elapsed;
        const attenuation = Math.exp(-sourceDistance[u] / parameters.horizon);
        let cost = parameters.risk * Math.exp(-Math.max(0, gap) / 5) * attenuation;
        if (u === from) {
          cost += this.crossing(from, edge, obs.goblins);
          if (edge.to === memory.nodes.at(-2)) cost += parameters.reversal;
          if (mode === "recover") cost += memory.nodes.filter(n => n === edge.to).length * 5;
          const escapes = this.graph.adj[edge.to].filter(next => next.to !== from
            && danger[next.to] > edge.weight + next.weight + 1).length;
          if (!escapes && danger[edge.to] <= edge.weight + 3) cost += parameters.risk * 0.75;
        }
        return cost;
      };
      let choice: number | null = null, best = Infinity, target = nearest.gift;
      const tree = this.config.movement.policy === "all-goal"
        ? this.graph.search(from, penalty, legal, this.config.movement.expansions) : undefined;
      if (tree) this.expansions += tree.order.length;
      for (const candidate of tree ? candidates : candidates.slice(0, this.config.movement.candidates)) {
        if (candidate.node === from) return null;
        if (candidate.distance > this.tMax - obs.tick) continue;
        const route = tree ? { cost: tree.distance[candidate.node], first: tree.first[candidate.node], expansions: 0,
          complete: Number.isFinite(tree.distance[candidate.node]) }
          : this.graph.astar(from, candidate.node, { legal, penalty, limit: this.config.movement.expansions });
        this.expansions += route.expansions;
        if (!route.complete) { this.truncated++; continue; }
        let score = route.cost + (mode === "sprint" ? 0 : candidate.onward * 0.12);
        if (candidate.gift === memory.target) score *= 0.96;
        if (score < best && legal.has(route.first)) { best = score; choice = route.first; target = candidate.gift; }
      }
      if (choice === null) {
        for (const edge of this.graph.adj[from]) {
          if (!legal.has(edge.to)) continue;
          const score = edge.weight + this.graph.distance(edge.to, nearest.node) + penalty(from, edge);
          if (score < best) { best = score; choice = edge.to; }
        }
      }
      memory.target = target;
      return choice;
    });
  }
}
