import { Graph } from "./graph.ts";
import { coverageStarts, giftRoutes, roadblocks, shortcutRoadblocks, slowTiles } from "./draft.ts";
import { featureConfig } from "./generated/feature-config.ts";
import type { StrategyConfig } from "./policy.ts";
import { interceptTasks } from "./interception.ts";
import type { Intercept } from "./interception.ts";
import type { ElfView, Goblin, GoblinView, Loadout, LoadoutView, Observation, Position, Road, SlowView, Static, Unit } from "./types.ts";

interface Pursuit { elf: number; node: number; eta: number; priority: number; }

function endpoint(unit: Position): number { return unit.node ?? unit.transit!.to; }
function remaining(unit: Position): number { return unit.transit ? unit.transit.weight - unit.transit.progress : 0; }

export class Strategy {
  stat: Static;
  base: Graph;
  goblinGraph: Graph;
  elfGraph: Graph;
  destinations: Record<string, number>;
  routes: Loadout = {};
  blocks: Road[] = [];
  closed = new Set<string>();
  history = new Map<number, number[]>();
  elfVisits = new Map<number, Map<number, number>>();
  targets = new Map<number, number>();

  config: StrategyConfig;

  constructor(stat: Static, config: StrategyConfig = featureConfig) {
    this.config = config;
    this.stat = stat;
    this.destinations = stat.side === "elf" ? stat.gift_dests ?? {} : {};
    this.base = new Graph(stat.graph);
    this.base.prepare(true);
    this.goblinGraph = this.base;
    this.elfGraph = this.base;
  }

  loadout(view: LoadoutView): Loadout {
    this.routes = this.config.elf.loadout.policy === "clustered-routes"
      ? giftRoutes(this.base, view.gift_ids, this.destinations, view.n_elves)
      : Object.fromEntries(Array.from({ length: view.n_elves }, (_, elf) => [elf,
        [...view.gift_ids].sort((a, b) => a - b).filter((_, i) => i % view.n_elves === elf)]));
    return Object.fromEntries(Object.entries(this.routes).map(([elf, route]) => [elf, [...route].reverse()]));
  }

  slowTiles(view: SlowView): number[] {
    if (this.config.elf.slow_tiles.policy === "secret-clear") return [];
    const routes = Object.fromEntries(Object.entries(view.carrying).map(([elf, gifts]) => [elf, [...gifts].reverse()]));
    return slowTiles(this.base, routes, this.destinations, view.n_slow_tiles, view.slow_ticks);
  }

  applyTiles(tiles: number[]): void {
    if (!tiles.length) { this.goblinGraph = this.base; return; }
    this.goblinGraph = new Graph(this.stat.graph, tiles, this.stat.slow_ticks ?? 1);
    this.goblinGraph.prepare(true);
  }

  goblinSetup(view: GoblinView): { starts: number[]; roadblocks: Road[] } {
    this.applyTiles(view.slow_tiles ?? []);
    this.blocks = this.config.goblin.goblin_setup.policy === "shortcut-control"
      ? shortcutRoadblocks(this.goblinGraph, view.n_roadblocks)
      : roadblocks(this.goblinGraph, view.n_roadblocks);
    this.elfGraph = new Graph(this.stat.graph, view.slow_tiles ?? [], this.stat.slow_ticks ?? 1, this.blocks);
    this.elfGraph.prepare();
    this.closed = new Set(this.blocks.map(([a, b]) => Graph.key(a, b)));
    return { starts: coverageStarts(this.goblinGraph, view.n_goblins), roadblocks: this.blocks };
  }

  elfStarts(view: ElfView): number[] {
    this.applyTiles(view.slow_tiles ?? []);
    this.blocks = view.roadblocks;
    this.elfGraph = this.blocks.length ? new Graph(this.stat.graph, view.slow_tiles ?? [], this.stat.slow_ticks ?? 1, this.blocks)
      : this.goblinGraph;
    if (this.elfGraph !== this.goblinGraph) this.elfGraph.prepare();
    const banned = new Set(Object.values(this.destinations));
    const starts: number[] = [];
    const safety = new Float64Array(this.base.n);
    for (let u = 0; u < this.base.n; u++) {
      safety[u] = Math.min(...view.goblin_starts.map(g => this.goblinGraph.distance(g, u)));
    }
    for (let elf = 0; elf < view.n_elves; elf++) {
      const gifts = view.carrying[elf] ?? [];
      let choice = view.default_starts[elf];
      let best = Infinity;
      for (let u = 0; u < this.base.n; u++) {
        if (banned.has(u) || view.goblin_starts.includes(u)) continue;
        const nearby = gifts.map(g => this.elfGraph.distance(u, this.destinations[g])).sort((a, b) => a - b);
        const travel = (nearby[0] ?? 0) + 0.18 * (nearby[1] ?? 0) + 0.10 * (nearby[2] ?? 0);
        const crowd = starts.reduce((sum, other) => sum + Math.max(0, 8 - this.elfGraph.distance(u, other)), 0);
        let cost = travel - this.config.elf.elf_starts.safety * Math.min(45, safety[u])
          + (safety[u] < 4 ? 45 : 0) + crowd;
        if (this.config.elf.elf_starts.policy === "burst-safe") {
          const remaining = new Set(gifts);
          let cursor = u, elapsed = 0, burst = 0;
          for (let step = 0; step < 3 && remaining.size; step++) {
            let next = -1, distance = Infinity;
            for (const gift of remaining) {
              const d = this.elfGraph.distance(cursor, this.destinations[gift]);
              if (d < distance) { distance = d; next = gift; }
            }
            if (next < 0) break;
            cursor = this.destinations[next];
            elapsed += distance;
            burst += Math.min(8, Math.max(-8, safety[cursor] - elapsed));
            remaining.delete(next);
          }
          cost += 0.15 * elapsed - 0.55 * burst
            + 3 * this.goblinGraph.centrality[u]
            + (this.elfGraph.adj[u].length < 2 ? 12 : 0);
        }
        if (cost < best) { best = cost; choice = u; }
      }
      starts.push(choice);
    }
    return starts;
  }

  remember(unit: Position): void {
    if (unit.node === null) return;
    const nodes = this.history.get(unit.idx) ?? [];
    if (nodes[nodes.length - 1] === unit.node) return;
    nodes.push(unit.node);
    if (nodes.length > 6) nodes.shift();
    this.history.set(unit.idx, nodes);
    const visits = this.elfVisits.get(unit.idx) ?? new Map<number, number>();
    visits.set(unit.node, (visits.get(unit.node) ?? 0) + 1);
    this.elfVisits.set(unit.idx, visits);
  }

  goblinArrival(goblin: Goblin, node: number): number {
    return remaining(goblin) + goblin.destroy_timer + this.goblinGraph.distance(endpoint(goblin), node);
  }

  crossingRisk(from: number, to: number, weight: number, goblins: Goblin[]): number {
    let risk = 0;
    for (const goblin of goblins) {
      if (goblin.destroy_timer > 0) continue;
      if (goblin.node === to) risk += weight <= 3 ? 48 : 28;
      const t = goblin.transit;
      if (!t) continue;
      if (t.frm === to && t.to === from) risk += 90;
      if (t.to === to) {
        const gap = Math.abs(remaining(goblin) - weight);
        if (gap <= 1) risk += 65;
        else if (gap <= 3) risk += 25;
      }
    }
    return risk;
  }

  elfMoves(obs: Observation): (number | null)[] {
    const danger = new Float64Array(this.base.n).fill(Infinity);
    for (const goblin of obs.goblins) {
      for (let node = 0; node < this.base.n; node++) danger[node] = Math.min(danger[node], this.goblinArrival(goblin, node));
    }
    return obs.my.map(unit => {
      this.remember(unit);
      if (unit.node === null || !unit.legal_targets.length) return null;
      const from = unit.node;
      const gifts = obs.carrying?.[unit.idx] ?? [];
      if (!gifts.length) return this.decoyMove(unit, obs, danger);
      const recent = this.history.get(unit.idx) ?? [];
      const legal = new Set(unit.legal_targets);
      const blocked = new Set(this.elfGraph.adj[from].filter(e => !legal.has(e.to)).map(e => e.id));
      const search = this.elfGraph.search(from, blocked, -1, (u, edge) => {
        const approach = 7 * Math.exp(-danger[edge.to] / 5) * Math.exp(-this.elfGraph.distance(from, u) / 24);
        if (u !== from) return approach;
        const reversal = edge.to === recent[recent.length - 2] ? 7 : recent.includes(edge.to) ? 2 : 0;
        return approach + reversal + this.crossingRisk(from, edge.to, edge.weight, obs.goblins);
      });
      let target = -1;
      let score = Infinity;
      for (const gift of gifts) {
        const dest = this.destinations[gift];
        let onward = Infinity;
        for (const other of gifts) {
          if (other !== gift) onward = Math.min(onward, this.elfGraph.distance(dest, this.destinations[other]));
        }
        let cost = search.distance[dest] + (Number.isFinite(onward) ? 0.18 * onward : 0);
        if (this.targets.get(unit.idx) === gift) cost *= 0.91;
        if (this.elfGraph.distance(from, dest) > this.stat.t_max - obs.tick) cost += 10000;
        if (cost < score) { score = cost; target = gift; }
      }
      if (target >= 0) {
        this.targets.set(unit.idx, target);
        const dest = this.destinations[target];
        if (dest === from) return null;
        const step = search.first[dest];
        if (legal.has(step)) return step;
      }
      return unit.legal_targets[0];
    });
  }

  decoyMove(unit: Unit, obs: Observation, danger: Float64Array): number | null {
    let choice: number | null = null;
    let score = -Infinity;
    const loaded = obs.elves.filter(e => e.idx !== unit.idx && (obs.carrying?.[e.idx]?.length ?? 0) > 0);
    for (const target of unit.legal_targets) {
      const separation = loaded.length ? Math.min(...loaded.map(e => this.goblinGraph.distance(endpoint(e), target))) : 0;
      const value = separation - 0.3 * danger[target];
      if (value > score) { score = value; choice = target; }
    }
    return choice;
  }

  pursuitTasks(obs: Observation): Pursuit[] {
    const tasks: Pursuit[] = [];
    for (const elf of obs.elves) {
      this.remember(elf);
      const node = endpoint(elf);
      const eta = remaining(elf);
      tasks.push({ elf: elf.idx, node, eta, priority: 1 });
      const history = this.history.get(elf.idx) ?? [];
      const previous = elf.transit?.frm ?? history[history.length - 2];
      const visits = this.elfVisits.get(elf.idx) ?? new Map<number, number>();
      const exits = this.goblinGraph.adj[node].filter(e => !this.closed.has(Graph.key(node, e.to)) && e.to !== previous);
      exits.sort((a, b) => {
        const value = (to: number) => this.goblinGraph.centrality[to] - 0.15 * (visits.get(to) ?? 0);
        return value(b.to) - value(a.to) || a.weight - b.weight || a.to - b.to;
      });
      for (const edge of exits.slice(0, 4)) {
        tasks.push({ elf: elf.idx, node: edge.to, eta: eta + edge.weight, priority: 0.72 });
      }
    }
    return tasks;
  }

  goblinMoves(obs: Observation): (number | null)[] {
    const tasks = this.pursuitTasks(obs);
    const active = obs.goblins.filter(g => g.destroy_timer === 0);
    const assignments = new Map<number, Pursuit>();
    const assignedTasks = new Set<number>();
    const travel = (goblin: Goblin, task: Pursuit) => remaining(goblin)
      + this.goblinGraph.distance(endpoint(goblin), task.node);
    for (let index = 0; index < tasks.length; index++) {
      const task = tasks[index];
      if (task.priority !== 1) continue;
      let choice: Goblin | undefined;
      let best = Infinity;
      for (const goblin of active) {
        if (assignments.has(goblin.idx)) continue;
        const cost = travel(goblin, task);
        if (cost < best) { best = cost; choice = goblin; }
      }
      if (choice) { assignments.set(choice.idx, task); assignedTasks.add(index); }
    }
    const pairs: { goblin: number; task: number; cost: number }[] = [];
    for (const goblin of active) {
      if (assignments.has(goblin.idx)) continue;
      for (let index = 0; index < tasks.length; index++) {
        if (assignedTasks.has(index)) continue;
        const task = tasks[index];
        const arrival = travel(goblin, task);
        const cost = arrival / task.priority + 0.35 * Math.max(0, arrival - task.eta);
        pairs.push({ goblin: goblin.idx, task: index, cost });
      }
    }
    pairs.sort((a, b) => a.cost - b.cost || a.goblin - b.goblin || a.task - b.task);
    for (const pair of pairs) {
      if (assignments.has(pair.goblin) || assignedTasks.has(pair.task)) continue;
      assignments.set(pair.goblin, tasks[pair.task]);
      assignedTasks.add(pair.task);
    }
    for (const goblin of active) {
      if (assignments.has(goblin.idx)) continue;
      let best = Infinity;
      let chosen: Pursuit | undefined;
      for (const task of tasks) {
        const crowd = [...assignments.values()].filter(a => a.node === task.node).length;
        const cost = travel(goblin, task) + 14 * crowd;
        if (cost < best) { best = cost; chosen = task; }
      }
      if (chosen) assignments.set(goblin.idx, chosen);
    }
    const outgoing = new Map<number, number>();
    return obs.my.map(unit => {
      if (unit.node === null || !unit.legal_targets.length) return null;
      const goblin = obs.goblins.find(g => g.idx === unit.idx)!;
      if (goblin.destroy_timer > 0) return null;
      const node = unit.node;
      for (const elf of obs.elves) {
        if (elf.transit?.to === node && unit.legal_targets.includes(elf.transit.frm)) return elf.transit.frm;
        if (elf.node !== null && unit.legal_targets.includes(elf.node) && this.goblinGraph.weight(node, elf.node) === 1) return elf.node;
      }
      const task = assignments.get(unit.idx);
      if (!task) return unit.legal_targets[0];
      if (task.node === node && task.eta > 0 && task.eta <= this.stat.goblin_max_dwell - goblin.dwell) return null;
      let chosen = unit.legal_targets[0];
      let best = Infinity;
      for (const next of unit.legal_targets) {
        const distance = this.goblinGraph.distance(next, task.node);
        const weight = this.goblinGraph.weight(node, next);
        let cost = weight + distance + 1.5 * (outgoing.get(next) ?? 0);
        if (task.node === node) {
          const elf = obs.elves.find(e => e.idx === task.elf)!;
          cost = weight + this.goblinGraph.distance(next, endpoint(elf)) - 2 * this.goblinGraph.centrality[next];
        }
        if (cost < best) { best = cost; chosen = next; }
      }
      outgoing.set(chosen, (outgoing.get(chosen) ?? 0) + 1);
      return chosen;
    });
  }

  temporalElfMoves(obs: Observation): (number | null)[] {
    const { risk, horizon, reversal } = this.config.elf.movement;
    const danger = new Float64Array(this.base.n).fill(Infinity);
    for (const goblin of obs.goblins) {
      for (let node = 0; node < this.base.n; node++) danger[node] = Math.min(danger[node], this.goblinArrival(goblin, node));
    }
    return obs.my.map(unit => {
      this.remember(unit);
      if (unit.node === null || !unit.legal_targets.length) return null;
      const gifts = obs.carrying?.[unit.idx] ?? [];
      if (!gifts.length) return this.decoyMove(unit, obs, danger);
      const from = unit.node, legal = new Set(unit.legal_targets);
      const recent = this.history.get(unit.idx) ?? [];
      const banned = new Set(this.elfGraph.adj[from].filter(edge => !legal.has(edge.to)).map(edge => edge.id));
      const search = this.elfGraph.search(from, banned, -1, (u, edge) => {
        const elapsed = this.elfGraph.distance(from, u) + edge.weight;
        const margin = danger[edge.to] - elapsed;
        const proximity = Math.exp(-this.elfGraph.distance(from, u) / horizon);
        let penalty = risk * Math.exp(-Math.max(0, margin) / 5) * proximity;
        if (u === from) {
          penalty += this.crossingRisk(from, edge.to, edge.weight, obs.goblins);
          penalty += edge.to === recent[recent.length - 2] ? reversal : 0;
          const escapes = this.elfGraph.adj[edge.to].filter(next => next.to !== from
            && danger[next.to] > edge.weight + next.weight + 1).length;
          if (!escapes && danger[edge.to] <= edge.weight + 4) penalty += risk;
          if (obs.goblins.some(g => g.destroy_timer === 0 && g.node === edge.to)) penalty += 100;
        }
        return penalty;
      });
      let target = -1, best = Infinity;
      for (const gift of gifts) {
        const dest = this.destinations[gift];
        let onward = Infinity;
        for (const next of gifts) if (next !== gift) onward = Math.min(onward, this.elfGraph.distance(dest, this.destinations[next]));
        let cost = search.distance[dest] + (Number.isFinite(onward) ? 0.15 * onward : 0);
        if (this.targets.get(unit.idx) === gift) cost *= 0.96;
        if (this.elfGraph.distance(from, dest) > this.stat.t_max - obs.tick) cost += 10000;
        if (cost < best) { best = cost; target = gift; }
      }
      if (target >= 0) {
        this.targets.set(unit.idx, target);
        const dest = this.destinations[target];
        if (dest === from) return null;
        const step = search.first[dest];
        if (legal.has(step)) return step;
      }
      return unit.legal_targets[0];
    });
  }

  interceptionMoves(obs: Observation): (number | null)[] {
    for (const elf of obs.elves) this.remember(elf);
    const { exits, crowd } = this.config.goblin.movement;
    const tasks = interceptTasks(obs, this.elfGraph, exits, this.history);
    const active = obs.goblins.filter(g => g.destroy_timer === 0);
    const assigned = new Map<number, Intercept>();
    const used = new Set<string>();
    const pressure = new Map<number, number>();
    const travel = (g: Goblin, task: Intercept) => remaining(g) + this.goblinGraph.distance(endpoint(g), task.node);
    const pairs = active.flatMap(g => tasks.map(task => {
      const arrival = travel(g, task);
      const late = Math.max(0, arrival - task.eta);
      const early = Math.max(0, task.eta - arrival - this.stat.goblin_max_dwell);
      return { goblin: g.idx, task, cost: arrival * 0.35 + late * 1.2 + early * 0.3
        + (1 - task.priority) * 12 };
    }));
    while (assigned.size < active.length) {
      let best = Infinity;
      let chosen: typeof pairs[number] | undefined;
      for (const pair of pairs) {
        if (assigned.has(pair.goblin) || used.has(pair.task.elf + ":" + pair.task.node)) continue;
        const cost = pair.cost + (pressure.get(pair.task.elf) ?? 0) * crowd;
        if (cost < best) { best = cost; chosen = pair; }
      }
      if (!chosen) break;
      assigned.set(chosen.goblin, chosen.task);
      used.add(chosen.task.elf + ":" + chosen.task.node);
      pressure.set(chosen.task.elf, (pressure.get(chosen.task.elf) ?? 0) + 1);
    }
    const outgoing = new Map<number, number>();
    return obs.my.map(unit => {
      if (unit.node === null || !unit.legal_targets.length) return null;
      const goblin = obs.goblins.find(g => g.idx === unit.idx)!;
      if (goblin.destroy_timer > 0) return null;
      const node = unit.node;
      for (const elf of obs.elves) {
        if (elf.transit?.to === node && unit.legal_targets.includes(elf.transit.frm)) return elf.transit.frm;
        if (elf.node !== null && unit.legal_targets.includes(elf.node) && this.goblinGraph.weight(node, elf.node) === 1) return elf.node;
      }
      const task = assigned.get(unit.idx);
      if (!task) return unit.legal_targets[0];
      if (task.node === node && task.eta > 0 && task.eta <= this.stat.goblin_max_dwell - goblin.dwell) return null;
      let choice = unit.legal_targets[0], best = Infinity;
      for (const next of unit.legal_targets) {
        const weight = this.goblinGraph.weight(node, next);
        let cost = weight + this.goblinGraph.distance(next, task.node) + 2 * (outgoing.get(next) ?? 0);
        if (task.node === node) {
          const elf = obs.elves.find(e => e.idx === task.elf)!;
          cost = weight + this.goblinGraph.distance(next, endpoint(elf));
          const elfCanUse = this.elfGraph.weight(node, next) < Infinity;
          if (elfCanUse) cost -= 3;
        }
        if (cost < best) { best = cost; choice = next; }
      }
      outgoing.set(choice, (outgoing.get(choice) ?? 0) + 1);
      return choice;
    });
  }

  moves(obs: Observation): (number | null)[] {
    const choices = this.stat.side === "elf"
      ? this.config.elf.movement.policy === "temporal-evasion" ? this.temporalElfMoves(obs) : this.elfMoves(obs)
      : this.config.goblin.movement.policy === "timed-interception" ? this.interceptionMoves(obs) : this.goblinMoves(obs);
    return obs.my.map((unit, i) => unit.node !== null && unit.legal_targets.includes(choices[i] as number) ? choices[i] : null);
  }
}
