import { assign } from "./assignment.ts";
import { endpoint, remaining } from "./elf.ts";
import type { Graph } from "./graph.ts";
import type { GoblinMode, StrategyConfig } from "./policy.ts";
import type { Goblin, Position, Unit } from "./types.ts";

export interface PublicObservation { tick: number; score: number; elves: Position[]; goblins: Goblin[]; my: Unit[]; }
interface Track { nodes: number[]; visits: Map<number, number>; lastScoreTick: number; }
interface Task { elf: number; node: number; eta: number; probability: number; mode: GoblinMode; slot: number; }
export function goblinMode(remainingTime: number, tick: number, repetitions: number, commitment: number,
  shortcut: number, config: StrategyConfig["goblin"]["movement"]): GoblinMode {
  if (remainingTime <= config.endgame) return "finish";
  if (repetitions >= config.loop) return "sweep";
  if (tick > 25 && (commitment > 1 || shortcut > 2)) return "intercept";
  return "contain";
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
  lastScore = 0;
  empty = new Set<number>();
  previous?: PublicObservation;
  constructor(graph: Graph, evader: Graph, tMax: number, maxDwell: number, config: StrategyConfig["goblin"]) {
    this.graph = graph; this.evader = evader; this.tMax = tMax; this.maxDwell = maxDwell; this.config = config;
  }
  observe(obs: PublicObservation): void {
    if (this.config.movement.policy === "public-empty-assignment"
      && obs.elves.length <= this.config.movement.max_empty_elves) this.observeEmpty(obs);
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
        if ([old.node, goblin.node].some(n => n !== null && occupied.includes(n))) this.empty.add(elf.idx);
      }
    }
    this.previous = obs;
  }
  tasks(obs: PublicObservation): Task[] {
    const tasks: Task[] = [];
    for (const elf of obs.elves) {
      if (this.empty.has(elf.idx)) continue;
      const track = this.tracks.get(elf.idx)!;
      const node = endpoint(elf), eta = remaining(elf);
      const previous = elf.transit?.frm ?? track.nodes.at(-2) ?? node;
      const repetitions = track.nodes.length - new Set(track.nodes).size;
      const shortcut = this.evader.distance(previous, node) - this.graph.distance(previous, node);
      const mode = goblinMode(this.tMax - obs.tick, obs.tick, repetitions, eta, shortcut, this.config.movement);
      this.modes.set(elf.idx, mode);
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
  moves(obs: PublicObservation): (number | null)[] {
    this.observe(obs);
    const tasks = this.tasks(obs), assigned = this.assignTasks(obs, tasks);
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
