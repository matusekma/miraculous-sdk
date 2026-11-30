import type { Graph } from "./graph.ts";
import type { Observation, Position } from "./types.ts";

export interface Intercept { elf: number; node: number; eta: number; priority: number; }
export function endpoint(unit: Position): number { return unit.node ?? unit.transit!.to; }
export function remaining(unit: Position): number { return unit.transit ? unit.transit.weight - unit.transit.progress : 0; }

export function interceptTasks(obs: Observation, graph: Graph, exits: number,
  previous: Map<number, number[]>): Intercept[] {
  const tasks: Intercept[] = [];
  for (const elf of obs.elves) {
    const node = endpoint(elf), eta = remaining(elf);
    const history = previous.get(elf.idx) ?? [];
    const behind = elf.transit?.frm ?? history[history.length - 2];
    tasks.push({ elf: elf.idx, node, eta, priority: 1 });
    const options = graph.adj[node].map(edge => {
      const forward = behind !== undefined ? graph.distance(behind, edge.to) - graph.distance(behind, node) : 0;
      return { edge, score: forward / edge.weight - 0.3 * graph.centrality[edge.to]
        - (edge.to === behind ? 2 : 0) - 0.08 * edge.weight };
    }).sort((a, b) => b.score - a.score || a.edge.to - b.edge.to);
    for (const { edge } of options.slice(0, exits)) {
      tasks.push({ elf: elf.idx, node: edge.to, eta: eta + edge.weight,
        priority: edge.to === behind ? 0.45 : 0.88 });
      const onward = graph.adj[edge.to].filter(next => next.to !== node)
        .sort((a, b) => a.weight - b.weight || a.to - b.to)[0];
      if (onward) tasks.push({ elf: elf.idx, node: onward.to, eta: eta + edge.weight + onward.weight, priority: 0.58 });
    }
  }
  return tasks;
}
