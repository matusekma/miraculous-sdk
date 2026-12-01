import { grammar } from "../src/policy.ts";
import type { StrategyConfig } from "../src/policy.ts";

type Side = "elf" | "goblin";
type ParameterRange = readonly [number, number, boolean];
type StandardRule = { readonly policy: string | readonly string[]; readonly parameters: Record<string, ParameterRange> };
type SelectorRule = { readonly selector: { readonly metrics: Record<string, ParameterRange>; readonly modes: Record<string, readonly string[]> } };
type FeatureRule = StandardRule | SelectorRule;
type SelectorCondition = { metric: string; comparison: "=" | "<=" | ">="; value: number };
type CompiledSelector = { mode: string; algorithm: string; priority: number; conditions: SelectorCondition[]; fallback: boolean };
type CompiledFeatures = Record<string, Record<string, string | number> | CompiledSelector[]>;

const unsigned = "(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?";
const signed = "-?" + unsigned;

function within(value: number, [min, max, integer]: ParameterRange, name: string): number {
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value)))
    throw new Error("out of range: " + name);
  return value;
}

export function compileFeature(source: string, side: Side): CompiledFeatures {
  const lines = source.split(/\r?\n/).map((text, i) => ({ text: text.trim(), line: i + 1 })).filter(x => x.text);
  let cursor = 0;
  const take = (pattern: RegExp, expected: string): RegExpMatchArray => {
    const line = lines[cursor++];
    const match = line?.text.match(pattern);
    if (!match) throw new Error(side + ":" + (line?.line ?? "EOF") + ": expected " + expected);
    return match;
  };
  take(new RegExp("^Feature: " + (side === "elf" ? "Elf" : "Goblin") + "$"), "matching feature");
  const rules: Record<string, FeatureRule> = grammar[side];
  const result: CompiledFeatures = Object.create(null);
  const names = new Set<string>();
  while (cursor < lines.length) {
    const name = take(/^Scenario: ([A-Za-z][A-Za-z0-9 -]{0,100})$/, "scenario")[1];
    if (names.has(name)) throw new Error("duplicate scenario: " + name);
    names.add(name);
    take(new RegExp("^Given side is " + side + "$"), "matching side");
    const phase = take(/^When phase is ([a-z_]+)$/, "phase")[1];
    if (!Object.hasOwn(rules, phase)) throw new Error("unknown phase: " + phase);
    const rule = rules[phase];
    if ("selector" in rule) {
      const entries = result[phase] ?? [];
      if (!Array.isArray(entries)) throw new Error("duplicate phase: " + phase);
      const mode = take(/^Then select ([a-z-]+)$/, "mode")[1];
      if (!Object.hasOwn(rule.selector.modes, mode)) throw new Error("unknown mode: " + mode);
      const priority = within(Number(take(new RegExp("^And priority = (" + unsigned + ")$"), "priority")[1]), [1, 100000, true], "priority");
      const algorithm = take(/^And algorithm = ([a-z-]+)$/, "algorithm")[1];
      if (!rule.selector.modes[mode].includes(algorithm)) throw new Error("unknown algorithm: " + algorithm);
      const conditions: SelectorCondition[] = [];
      while (cursor < lines.length && lines[cursor].text.startsWith("And metric ")) {
        const [, metric, comparison, numeric] = take(new RegExp("^And metric ([a-z_]+) (=|<=|>=) (" + signed + ")$"), "metric condition");
        if (!Object.hasOwn(rule.selector.metrics, metric)) throw new Error("unknown metric: " + metric);
        if (conditions.some(condition => condition.metric === metric)) throw new Error("duplicate metric: " + metric);
        conditions.push({ metric, comparison: comparison as SelectorCondition["comparison"], value: within(Number(numeric), rule.selector.metrics[metric], metric) });
      }
      const fallback = take(/^And fallback = (true|false)$/, "fallback")[1] === "true";
      if (fallback ? conditions.length : !conditions.length) throw new Error(fallback ? "fallback has metrics" : "selector rule has no metrics");
      entries.push({ mode, algorithm, priority, conditions, fallback });
      result[phase] = entries;
      continue;
    }
    if (Object.hasOwn(result, phase)) throw new Error("duplicate phase: " + phase);
    const policy = take(/^Then select ([a-z-]+)$/, "policy")[1];
    if (!(typeof rule.policy === "string" ? policy === rule.policy : rule.policy.includes(policy))) throw new Error("unknown policy: " + policy);
    const config: Record<string, string | number> = { policy };
    while (cursor < lines.length && lines[cursor].text.startsWith("And ")) {
      const [, key, numeric] = take(new RegExp("^And ([a-z_]+) = (" + unsigned + ")$"), "numeric parameter");
      if (!Object.hasOwn(rule.parameters, key)) throw new Error("unknown parameter: " + key);
      if (Object.hasOwn(config, key)) throw new Error("duplicate parameter: " + key);
      config[key] = within(Number(numeric), rule.parameters[key], key);
    }
    for (const key of Object.keys(rule.parameters)) if (!Object.hasOwn(config, key)) throw new Error("missing parameter: " + key);
    result[phase] = config;
  }
  for (const [phase, rule] of Object.entries(rules)) {
    if (!Object.hasOwn(result, phase)) throw new Error("missing phase: " + phase);
    if ("selector" in rule) {
      const entries = result[phase];
      if (!Array.isArray(entries) || !entries.length) throw new Error("missing selector rules");
      const ordered = [...entries].sort((a, b) => a.priority - b.priority);
      if (ordered.some((entry, i) => i && entry.priority === ordered[i - 1].priority)) throw new Error("duplicate priority");
      const fallbacks = ordered.filter(entry => entry.fallback);
      if (fallbacks.length !== 1 || ordered.at(-1) !== fallbacks[0]) throw new Error("missing final fallback");
      result[phase] = ordered;
    }
  }
  return result;
}

export function compileFeatures(elf: string, goblin: string): StrategyConfig {
  return { elf: compileFeature(elf, "elf"), goblin: compileFeature(goblin, "goblin") } as unknown as StrategyConfig;
}

export function emitTypeScript(config: StrategyConfig): string {
  return 'import type { StrategyConfig } from "../policy.ts";\n\nexport const featureConfig = '
    + JSON.stringify(config, null, 2) + " as const satisfies StrategyConfig;\n";
}
