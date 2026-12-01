import { assign } from "./assignment.ts";
import { ArrivalEnvelope } from "./arrival-envelope.ts";
import { goblinETA } from "./timed-routing.ts";
import { endpoint, remaining } from "./elf.ts";
import type { Graph } from "./graph.ts";
import { selectMode } from "./policy.ts";
import type { GoblinAlgorithm, GoblinMetric, GoblinMode, StrategyConfig } from "./policy.ts";
import type { Goblin, Position, Unit } from "./types.ts";

export interface PublicObservation { tick: number; score: number; elves: Position[]; goblins: Goblin[]; my: Unit[]; }
export function crossedDuringTick(beforeElf: Position, elf: Position, beforeGoblin: Position, goblin: Position): boolean {
  const road = beforeElf.transit ?? elf.transit;
  const opposite = beforeGoblin.transit ?? goblin.transit;
  if (!road || !opposite || road.frm !== opposite.to || road.to !== opposite.frm || road.weight !== opposite.weight) return false;
  const progress = (before: Position, after: Position, frm: number, to: number): [number, number] | null => {
    const start = before.transit?.progress ?? (before.node === frm ? 0 : -1);
    const end = after.transit?.progress ?? (after.node === to ? road.weight : -1);
    return start >= 0 && end >= start && end - start === 1 ? [start, end] : null;
  };
  const a = progress(beforeElf, elf, road.frm, road.to), b = progress(beforeGoblin, goblin, road.to, road.frm);
  return !!a && !!b && a[0] + b[0] <= road.weight && a[1] + b[1] >= road.weight;
}
interface Track { nodes: number[]; visits: Map<number, number>; lastScoreTick: number; }
interface Task { elf: number; node: number; eta: number; probability: number; mode: GoblinMode; slot: number; }
export type GoblinSignals = Record<GoblinMetric, number>;
export function goblinMode(signals: GoblinSignals, config: StrategyConfig["goblin"]): GoblinMode {
  return selectMode(signals, config.mode_selector).mode;
}

export function headingWeight(solo: number, ahead: number, visibleElves: number, span: number): number {
  return solo + (ahead - solo) * Math.min(1, Math.max(0, visibleElves - 1) / span);
}

export class GoblinController {
  graph: Graph;
  evader: Graph;
  config: StrategyConfig["goblin"];
  tMax: number;
  maxDwell: number;
  tracks = new Map<number, Track>();
  previousTasks = new Map<number, number>();
  modes = new Map<number, GoblinMode>();
  algorithms = new Map<number, GoblinAlgorithm>();
  lastScore = 0;
  empty = new Set<number>();
  previous?: PublicObservation;
  territoryNodes: Int32Array[] = [];
  territoryOther: Float64Array;
  constructor(graph: Graph, evader: Graph, tMax: number, maxDwell: number, config: StrategyConfig["goblin"]) {
    this.graph = graph; this.evader = evader; this.tMax = tMax; this.maxDwell = maxDwell; this.config = config;
    this.territoryOther = new Float64Array(graph.n);
  }
  observe(obs: PublicObservation): void {
    if (obs.elves.length <= this.config.movement.max_empty_elves) this.observeEmpty(obs);
    for (const elf of obs.elves) {
      const track = this.tracks.get(elf.idx) ?? { nodes: [], visits: new Map<number, number>(), lastScoreTick: -100 };
      if (elf.node !== null && track.nodes.at(-1) !== elf.node) {
        track.nodes.push(elf.node);
        if (track.nodes.length > 10) track.nodes.shift();
        track.visits.set(elf.node, (track.visits.get(elf.node) ?? 0) + 1);
      }
      if (obs.score > this.lastScore && elf.node !== null) track.lastScoreTick = obs.tick;
      this.tracks.set(elf.idx, track);
    }
    this.lastScore = obs.score;
  }
  observeEmpty(obs: PublicObservation): void {
    const previous = this.previous;
    if (previous && obs.tick === previous.tick + 1) for (const elf of obs.elves) {
      const before = previous.elves.find(e => e.idx === elf.idx);
      if (!before) continue;
      const occupied = [before.node, elf.node].filter(n => n !== null);
      for (const goblin of obs.goblins) {
        const old = previous.goblins.find(g => g.idx === goblin.idx);
        if (!old || old.destroy_timer || goblin.destroy_timer) continue;
        if ([old.node, goblin.node].some(n => n !== null && occupied.includes(n))
          || (this.config.inference.policy === "node-and-crossing-evidence"
            && crossedDuringTick(before, elf, old, goblin))) this.empty.add(elf.idx);
      }
    }
    this.previous = obs;
  }
  taskSignals(obs: PublicObservation, elf: Position, track: Track): GoblinSignals {
    const node = endpoint(elf), previous = elf.transit?.frm ?? track.nodes.at(-2) ?? node;
    return { remaining: this.tMax - obs.tick, repetitions: track.nodes.length - new Set(track.nodes).size,
      commitment: remaining(elf), shortcut: this.evader.distance(previous, node) - this.graph.distance(previous, node), elapsed: obs.tick };
  }
  decision(obs: PublicObservation) {
    const signals = obs.elves.map(elf => this.taskSignals(obs, elf, this.tracks.get(elf.idx) ?? { nodes: [], visits: new Map(), lastScoreTick: -100 }));
    return selectMode({ remaining: this.tMax - obs.tick,
      repetitions: Math.max(0, ...signals.map(signal => signal.repetitions)),
      commitment: Math.max(0, ...signals.map(signal => signal.commitment)),
      shortcut: Math.max(0, ...signals.map(signal => signal.shortcut)), elapsed: obs.tick }, this.config.mode_selector);
  }
  tasks(obs: PublicObservation, excludeEmpty = true): Task[] {
    const tasks: Task[] = [];
    for (const elf of obs.elves) {
      if (excludeEmpty && this.empty.has(elf.idx)) continue;
      const track = this.tracks.get(elf.idx)!;
      const node = endpoint(elf), eta = remaining(elf);
      const previous = elf.transit?.frm ?? track.nodes.at(-2) ?? node;
      const decision = selectMode(this.taskSignals(obs, elf, track), this.config.mode_selector);
      const mode = decision.mode;
      this.modes.set(elf.idx, mode); this.algorithms.set(elf.idx, decision.algorithm);
      const root: Task = { elf: elf.idx, node, eta, probability: 1, mode, slot: 0 };
      tasks.push(root);
      const seen = new Set([node]);
      let frontier = [{ task: root, previous }];
      for (let depth = 1; depth <= this.config.movement.depth; depth++) {
        const nextLayer: typeof frontier = [];
        for (const state of frontier) {
          const exits = this.evader.adj[state.task.node].map(edge => {
            const forward = this.evader.distance(previous, edge.to) - this.evader.distance(previous, state.task.node);
            let preference = 1 + Math.max(-1, Math.min(1, forward / edge.weight)) * 0.3;
            if (edge.to === state.previous) preference *= mode === "sweep" ? 0.8 : 0.18;
            preference *= 1 + 0.15 * this.evader.centrality[edge.to];
            if (mode !== "sweep") preference /= 1 + 0.12 * Math.min(4, track.visits.get(edge.to) ?? 0);
            if (obs.tick - track.lastScoreTick < 5 && edge.to === previous) preference *= 0.7;
            return { edge, preference };
          }).sort((a, b) => b.preference - a.preference || a.edge.weight - b.edge.weight || a.edge.to - b.edge.to)
            .slice(0, this.config.movement.exits);
          const best = exits[0]?.preference ?? 1;
          for (const { edge, preference } of exits) {
            if (seen.has(edge.to)) continue;
            nextLayer.push({ task: { elf: elf.idx, node: edge.to, eta: state.task.eta + edge.weight,
              probability: state.task.probability * (preference / best) * 0.8, mode, slot: 0 }, previous: state.task.node });
          }
        }
        nextLayer.sort((a, b) => b.task.probability - a.task.probability || a.task.eta - b.task.eta || a.task.node - b.task.node);
        frontier = [];
        for (const state of nextLayer) {
          if (seen.has(state.task.node)) continue;
          seen.add(state.task.node);
          frontier.push(state);
          tasks.push(state.task);
          if (frontier.length >= this.config.movement.exits * 2) break;
        }
      }
    }
    return tasks;
  }
  assignTasks(obs: PublicObservation, tasks: Task[]): Map<number, Task> {
    const active = obs.goblins.filter(g => !g.destroy_timer).sort((a, b) => a.idx - b.idx);
    const assigned = new Map<number, Task>();
    if (!active.length || !tasks.length) return assigned;
    const roots = tasks.filter(t => t.probability === 1);
    const chaseRows = roots.slice(0, active.length);
    const chasers = assign(chaseRows.map(task => active.map(g => remaining(g) + this.graph.distance(endpoint(g), task.node)
      - (this.previousTasks.get(g.idx) === task.node ? this.config.movement.inertia : 0))));
    for (let i = 0; i < chasers.length; i++) assigned.set(active[chasers[i]].idx, chaseRows[i]);
    const hunters = active.filter(g => !assigned.has(g.idx));
    if (!hunters.length) return assigned;
    const slots = tasks.filter(t => t.probability < 1);
    if (!slots.length) slots.push(...roots.map(t => ({ ...t, slot: 1 })));
    const originals = [...slots];
    let duplicate = 1;
    while (slots.length < hunters.length) { slots.push(...originals.map(t => ({ ...t, slot: duplicate }))); duplicate++; }
    const costs = hunters.map(g => slots.map(task => {
      const arrival = remaining(g) + this.graph.distance(endpoint(g), task.node);
      const parameters = this.config[task.mode];
      const dwell = endpoint(g) === task.node ? this.maxDwell - g.dwell : this.maxDwell;
      const late = Math.max(0, arrival - task.eta), early = Math.max(0, task.eta - arrival - dwell);
      return arrival * (task.mode === "finish" || task.mode === "sweep" ? 0.65 : 0.35)
        + parameters.late * late + parameters.early * early + (1 - task.probability) * 12
        + task.slot * parameters.crowd
        - (this.previousTasks.get(g.idx) === task.node ? this.config.movement.inertia : 0);
    }));
    const allocation = assign(costs);
    for (let i = 0; i < hunters.length; i++) assigned.set(hunters[i].idx, slots[allocation[i]]);
    return assigned;
  }
  territoryMoves(obs: PublicObservation, assigned: Map<number, Task>): (number | null)[] {
    const parameters = this.config.territory, n = this.graph.n;
    const activeElves = obs.elves.filter(e => !this.empty.has(e.idx));
    const headingBias = headingWeight(parameters.solo_ahead, parameters.ahead, obs.elves.length, parameters.ahead_span);
    const fields = obs.goblins.map(g => Float64Array.from({ length: n }, (_, node) => goblinETA(this.graph, g, node)));
    const envelope = new ArrivalEnvelope(fields, n);
    const elfFields = activeElves.map(e => {
      const to = endpoint(e), from = e.transit?.frm ?? this.tracks.get(e.idx)?.nodes.at(-2) ?? to;
      const headingDistance = this.evader.distance(from, to);
      const times = Float64Array.from({ length: n }, (_, node) => remaining(e) + this.evader.distance(to, node));
      const weights = Float64Array.from({ length: n }, (_, node) => {
        const ahead = from !== to && this.evader.distance(from, node) >= headingDistance + this.evader.distance(to, node);
        return (ahead ? headingBias : 1) * parameters.proximity / (parameters.proximity + times[node]);
      });
      return { elf: e, times, weights };
    });
    const order = obs.goblins.map((g, index) => ({ g, index }))
      .filter(({ g }) => g.node !== null && !g.destroy_timer)
      .sort((a, b) => Math.min(...activeElves.map(e => this.graph.distance(a.g.node!, endpoint(e))))
        - Math.min(...activeElves.map(e => this.graph.distance(b.g.node!, endpoint(e)))) || a.g.idx - b.g.idx);
    while (this.territoryNodes.length < activeElves.length) this.territoryNodes.push(new Int32Array(n));
    const lengths = new Int32Array(activeElves.length);
    const choices = new Map<number, number | null>();
    for (let pass = 0; pass < parameters.passes; pass++) for (const { g, index } of order) {
      const unit = obs.my.find(u => u.idx === g.idx)!;
      const from = unit.node!, legal: (number | null)[] = [...unit.legal_targets];
      if (g.dwell < this.maxDwell) legal.unshift(null);
      if (!legal.length) continue;
      const other = this.territoryOther;
      envelope.excluding(index, other);
      for (let j = 0; j < elfFields.length; j++) {
        let length = 0;
        for (let node = 0; node < n; node++) if (elfFields[j].times[node] < other[node]) this.territoryNodes[j][length++] = node;
        lengths[j] = length;
      }
      let best = Infinity, choice = legal[0];
      for (const next of legal) {
        const to = next ?? from, delay = next === null ? 0 : this.graph.weight(from, next) - 1;
        let cost = 0;
        for (let j = 0; j < elfFields.length; j++) {
          const field = elfFields[j], nodes = this.territoryNodes[j], distance = this.graph.distances[to];
          for (let k = 0; k < lengths[j]; k++) {
            const node = nodes[k];
            if (field.times[node] < delay + distance[node]) cost += field.weights[node];
          }
          const elf = field.elf;
          if (next !== null && ((delay === 0 && endpoint(elf) === next && (elf.node !== null || remaining(elf) <= 1))
            || (elf.transit?.to === from && elf.transit.frm === next))) cost -= parameters.catch;
        }
        const task = assigned.get(g.idx);
        if (task) cost += parameters.approach * (delay + this.graph.distance(to, task.node));
        if (cost < best) { best = cost; choice = next; }
      }
      choices.set(g.idx, choice);
      const to = choice ?? from, delay = choice === null ? 0 : this.graph.weight(from, choice) - 1;
      envelope.update(index, this.graph.distances[to], delay);
    }
    return obs.my.map(unit => choices.get(unit.idx) ?? (unit.node !== null && !obs.goblins.find(g => g.idx === unit.idx)!.destroy_timer
      && obs.goblins.find(g => g.idx === unit.idx)!.dwell >= this.maxDwell ? unit.legal_targets[0] ?? null : null));
  }
  moves(obs: PublicObservation): (number | null)[] {
    this.observe(obs);
    const decision = this.decision(obs);
    const tasks = this.tasks(obs, decision.algorithm !== "public-assignment"), assigned = this.assignTasks(obs, tasks);
    if (decision.algorithm === "territory-assignment") return this.territoryMoves(obs, assigned);
    const outgoing = new Map<number, number>();
    return obs.my.map(unit => {
      if (unit.node === null || !unit.legal_targets.length) return null;
      const goblin = obs.goblins.find(g => g.idx === unit.idx)!;
      if (goblin.destroy_timer) return null;
      const from = unit.node;
      for (const elf of obs.elves) {
        if (this.empty.has(elf.idx)) continue;
        if (elf.transit?.to === from && unit.legal_targets.includes(elf.transit.frm)) return elf.transit.frm;
        if (elf.node !== null && unit.legal_targets.includes(elf.node) && this.graph.weight(from, elf.node) === 1) return elf.node;
      }
      const task = assigned.get(unit.idx);
      if (!task) return unit.legal_targets[0];
      this.previousTasks.set(unit.idx, task.node);
      if (task.node === from && task.eta > 0 && task.eta <= this.maxDwell - goblin.dwell) return null;
      let best = Infinity, choice = unit.legal_targets[0];
      for (const next of unit.legal_targets) {
        const weight = this.graph.weight(from, next);
        let cost = weight + this.graph.distance(next, task.node) + (outgoing.get(next) ?? 0) * 1.5;
        if (task.node === from) {
          const elf = obs.elves.find(e => e.idx === task.elf)!;
          const future = tasks.filter(t => t.elf === task.elf && t.node !== from);
          const nearestFuture = future.length ? Math.min(...future.map(t => this.graph.distance(next, t.node) + (1 - t.probability) * 5))
            : this.graph.distance(next, endpoint(elf));
          cost = weight + nearestFuture + (outgoing.get(next) ?? 0) * 2;
        }
        if (cost < best) { best = cost; choice = next; }
      }
      outgoing.set(choice, (outgoing.get(choice) ?? 0) + 1);
      return choice;
    });
  }
}
