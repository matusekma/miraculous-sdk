export type Side = "elf" | "goblin";
export type Phase = "loadout" | "slow_tiles" | "goblin_setup" | "elf_starts" | "move";
export type Predicate = "always" | "unit is in transit" | "unit has no legal targets";
export type Action = "distribute gifts round-robin by gift id" | "place no slow tiles" | "use default starts" | "use default starts and no roadblocks" | "stay" | "choose first legal target or stay";

export interface Scenario {
  id: string;
  priority: number;
  side: Side;
  phase: Phase;
  predicate: Predicate;
  action: Action;
  file: string;
  line: number;
}

const phases: Record<Side, Phase[]> = {
  elf: ["loadout", "slow_tiles", "elf_starts", "move"],
  goblin: ["goblin_setup", "move"],
};

const allowedActions: Record<Phase, Action[]> = {
  loadout: ["distribute gifts round-robin by gift id"],
  slow_tiles: ["place no slow tiles"],
  goblin_setup: ["use default starts and no roadblocks"],
  elf_starts: ["use default starts"],
  move: ["stay", "choose first legal target or stay"],
};

function fail(file: string, line: number, message: string): never {
  throw new Error(file + ":" + line + ": " + message);
}

function lineValue(line: string, prefix: string, file: string, number: number): string {
  if (!line.startsWith(prefix)) fail(file, number, "expected " + prefix.trim());
  return line.slice(prefix.length);
}

export function parseFeature(source: string, file: string): Scenario[] {
  const lines = source.split(/\r?\n/).map((text, index) => ({ text: text.trim(), number: index + 1 })).filter(({ text }) => text.length > 0 && !text.startsWith("#"));
  if (!lines[0]?.text.startsWith("Feature: ")) fail(file, 1, "expected Feature header");
  const scenarios: Scenario[] = [];
  for (let cursor = 1; cursor < lines.length;) {
    const header = lines[cursor];
    if (header === undefined) break;
    const match = /^Scenario: ([a-z0-9-]+) priority (-?\d+)$/.exec(header.text);
    if (match === null) fail(file, header.number, "expected Scenario header");
    const given = lines[cursor + 1];
    const phase = lines[cursor + 2];
    const when = lines[cursor + 3];
    const then = lines[cursor + 4];
    if (given === undefined || phase === undefined || when === undefined || then === undefined) {
      fail(file, header.number, "incomplete scenario");
    }
    const side = lineValue(given.text, "Given side is ", file, given.number) as Side;
    const phaseName = lineValue(phase.text, "And phase is ", file, phase.number) as Phase;
    const predicate = lineValue(when.text, "When ", file, when.number) as Predicate;
    const action = lineValue(then.text, "Then ", file, then.number) as Action;
    scenarios.push({ id: match[1] ?? "", priority: Number(match[2]), side, phase: phaseName, predicate, action, file, line: header.number });
    cursor += 5;
  }
  return scenarios;
}

export function validate(scenarios: Scenario[]): void {
  const ids = new Set<string>();
  const groups = new Map<string, Scenario[]>();
  for (const scenario of scenarios) {
    if (ids.has(scenario.id)) fail(scenario.file, scenario.line, "duplicate scenario id " + scenario.id);
    ids.add(scenario.id);
    if (!phases[scenario.side]?.includes(scenario.phase)) fail(scenario.file, scenario.line, "invalid side and phase");
    if (!allowedActions[scenario.phase].includes(scenario.action)) fail(scenario.file, scenario.line, "invalid action for phase");
    if (scenario.phase !== "move" && scenario.predicate !== "always") fail(scenario.file, scenario.line, "draft scenarios require always");
    if (scenario.phase === "move" && !["always", "unit is in transit", "unit has no legal targets"].includes(scenario.predicate)) {
      fail(scenario.file, scenario.line, "unsupported move predicate");
    }
    const key = scenario.side + "/" + scenario.phase;
    const group = groups.get(key) ?? [];
    if (group.some((item) => item.priority === scenario.priority)) fail(scenario.file, scenario.line, "duplicate priority in " + key);
    group.push(scenario);
    groups.set(key, group);
  }
  for (const [side, sidePhases] of Object.entries(phases) as [Side, Phase[]][]) {
    for (const phase of sidePhases) {
      const group = groups.get(side + "/" + phase);
      if (group === undefined || !group.some((scenario) => scenario.predicate === "always")) {
        throw new Error("missing unconditional fallback for " + side + "/" + phase);
      }
      const ordered = group.slice().sort((left, right) => left.priority - right.priority);
      const fallback = ordered.findIndex((scenario) => scenario.predicate === "always");
      if (fallback !== ordered.length - 1) {
        const unreachable = ordered[fallback + 1];
        if (unreachable !== undefined) fail(unreachable.file, unreachable.line, "unreachable rule after unconditional fallback");
      }
    }
  }
}

function moveBody(scenarios: Scenario[]): string {
  const statements = scenarios.slice().sort((left, right) => left.priority - right.priority).map((scenario) => {
    const condition = scenario.predicate === "always" ? "true" : scenario.predicate === "unit is in transit" ? "unit.transit !== null" : "unit.legal_targets.length === 0";
    const result = scenario.action === "choose first legal target or stay" ? "firstLegalTargetOrStay(unit)" : "null";
    return "    if (" + condition + ") return " + result + ";";
  });
  return "  return current.my.map((unit) => {\n" + statements.join("\n") + "\n    return null;\n  });";
}

function group(scenarios: Scenario[], side: Side, phase: Phase): Scenario[] {
  return scenarios.filter((scenario) => scenario.side === side && scenario.phase === phase);
}

export function renderStrategy(scenarios: Scenario[]): string {
  validate(scenarios);
  const ids = scenarios.slice().sort((left, right) => left.id.localeCompare(right.id)).map((scenario) => scenario.id);
  const elfMove = moveBody(group(scenarios, "elf", "move"));
  const goblinMove = moveBody(group(scenarios, "goblin", "move"));
  return [
    'import type { Observation } from "../protocol.ts";',
    'import { firstLegalTargetOrStay, roundRobinGiftLoadout } from "../primitives.ts";',
    "",
    "export const generatedRuleIds = " + JSON.stringify(ids) + " as const;",
    "",
    "export function chooseLoadout(giftIds: number[], elfCount: number): Record<string, number[]> {",
    "  return roundRobinGiftLoadout(giftIds, elfCount);",
    "}",
    "",
    "export function chooseSlowTiles(): number[] {",
    "  return [];",
    "}",
    "",
    "export function chooseGoblinSetup(defaultStarts: number[]): { starts: number[]; roadblocks: number[][] } {",
    "  return { starts: defaultStarts, roadblocks: [] };",
    "}",
    "",
    "export function chooseElfStarts(defaultStarts: number[]): number[] {",
    "  return defaultStarts;",
    "}",
    "",
    "export function chooseElfMoves(current: Observation): (number | null)[] {",
    elfMove,
    "}",
    "",
    "export function chooseGoblinMoves(current: Observation): (number | null)[] {",
    goblinMove,
    "}",
    "",
    "export function chooseMoves(staticState: Record<string, unknown>, current: Observation): (number | null)[] {",
    '  return staticState.side === "goblin" ? chooseGoblinMoves(current) : chooseElfMoves(current);',
    "}",
    "",
  ].join("\n");
}
