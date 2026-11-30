import type { StrategyConfig } from "../src/policy.ts";

type PhaseRule = { policies: readonly string[]; parameters: Record<string, readonly [number, number, boolean]> };
const grammar: Record<string, Record<string, PhaseRule>> = {
  elf: {
    loadout: { policies: ["clustered-routes", "round-robin"], parameters: {} },
    slow_tiles: { policies: ["secret-clear", "protected-spine"], parameters: {} },
    elf_starts: { policies: ["burst-safe", "distance-safe"], parameters: { safety: [0, 2, false] } },
    movement: { policies: ["temporal-evasion", "local-evasion"], parameters: {
      risk: [0, 100, false], horizon: [1, 100, true], reversal: [0, 30, false] } }
  },
  goblin: {
    goblin_setup: { policies: ["shortcut-control", "traffic-control"], parameters: {} },
    movement: { policies: ["timed-interception", "centrality-pursuit"], parameters: {
      exits: [1, 8, true], crowd: [0, 30, false] } }
  }
};

export function compileFeature(source: string, side: "elf" | "goblin"): Record<string, Record<string, string | number>> {
  const lines = source.split(/\r?\n/).map((line, index) => ({ text: line.trim(), line: index + 1 }))
    .filter(line => line.text.length > 0);
  let cursor = 0;
  const take = (pattern: RegExp, description: string): RegExpMatchArray => {
    const line = lines[cursor++];
    const match = line?.text.match(pattern);
    if (!match) throw new Error(side + ":" + (line?.line ?? "EOF") + ": expected " + description);
    return match;
  };
  take(new RegExp("^Feature: " + (side === "elf" ? "Elf" : "Goblin") + "$"), "matching Feature header");
  const result: Record<string, Record<string, string | number>> = {};
  const names = new Set<string>();
  while (cursor < lines.length) {
    const name = take(/^Scenario: ([A-Za-z][A-Za-z0-9 -]{0,100})$/, "Scenario name")[1];
    if (names.has(name)) throw new Error("duplicate Scenario: " + name);
    names.add(name);
    take(new RegExp("^Given side is " + side + "$"), "matching Given side");
    const phase = take(/^When phase is ([a-z_]+)$/, "When phase")[1];
    if (!Object.hasOwn(grammar[side], phase)) throw new Error("unknown phase: " + phase);
    if (Object.hasOwn(result, phase)) throw new Error("duplicate phase: " + phase);
    const rule = grammar[side][phase];
    const policy = take(/^Then select ([a-z-]+)$/, "Then select policy")[1];
    if (!rule.policies.includes(policy)) throw new Error("unknown policy for " + phase + ": " + policy);
    const config: Record<string, string | number> = { policy };
    while (cursor < lines.length && lines[cursor].text.startsWith("And ")) {
      const [, key] = take(/^And ([a-z_]+) = (0|[1-9][0-9]*)(\.[0-9]+)?$/, "numeric And parameter");
      if (!Object.hasOwn(rule.parameters, key)) throw new Error("unknown parameter: " + key);
      if (Object.hasOwn(config, key)) throw new Error("duplicate parameter: " + key);
      const line = lines[cursor - 1].text;
      const value = Number(line.slice(line.indexOf(" = ") + 3));
      const [min, max, integer] = rule.parameters[key];
      if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value)))
        throw new Error("parameter out of range: " + key);
      config[key] = value;
    }
    for (const key of Object.keys(rule.parameters)) {
      if (!Object.hasOwn(config, key)) throw new Error("missing parameter: " + key);
    }
    result[phase] = config;
  }
  for (const phase of Object.keys(grammar[side])) {
    if (!Object.hasOwn(result, phase)) throw new Error("missing phase: " + phase);
  }
  return result;
}

export function compileFeatures(elf: string, goblin: string): StrategyConfig {
  return { elf: compileFeature(elf, "elf"), goblin: compileFeature(goblin, "goblin") } as unknown as StrategyConfig;
}

export function emitTypeScript(config: StrategyConfig): string {
  return 'import type { StrategyConfig } from "../policy.ts";\n\nexport const featureConfig = '
    + JSON.stringify(config, null, 2) + ' as const satisfies StrategyConfig;\n';
}
