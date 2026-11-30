import { grammar } from "../src/policy.ts";
import type { StrategyConfig } from "../src/policy.ts";

type Side = "elf" | "goblin";
type Rule = { readonly policy: string | readonly string[]; readonly parameters: Record<string, readonly [number, number, boolean]> };
export function compileFeature(source: string, side: Side): Record<string, Record<string, string | number>> {
  const lines = source.split(/\r?\n/).map((text, i) => ({ text: text.trim(), line: i + 1 })).filter(x => x.text);
  let cursor = 0;
  const take = (pattern: RegExp, expected: string): RegExpMatchArray => {
    const line = lines[cursor++];
    const match = line?.text.match(pattern);
    if (!match) throw new Error(side + ":" + (line?.line ?? "EOF") + ": expected " + expected);
    return match;
  };
  take(new RegExp("^Feature: " + (side === "elf" ? "Elf" : "Goblin") + "$"), "matching feature");
  const rules: Record<string, Rule> = grammar[side];
  const result: Record<string, Record<string, string | number>> = Object.create(null);
  const names = new Set<string>();
  while (cursor < lines.length) {
    const name = take(/^Scenario: ([A-Za-z][A-Za-z0-9 -]{0,100})$/, "scenario")[1];
    if (names.has(name)) throw new Error("duplicate scenario: " + name);
    names.add(name);
    take(new RegExp("^Given side is " + side + "$"), "matching side");
    const phase = take(/^When phase is ([a-z_]+)$/, "phase")[1];
    if (!Object.hasOwn(rules, phase)) throw new Error("unknown phase: " + phase);
    if (Object.hasOwn(result, phase)) throw new Error("duplicate phase: " + phase);
    const rule = rules[phase];
    const policy = take(/^Then select ([a-z-]+)$/, "policy")[1];
    if (!(typeof rule.policy === "string" ? policy === rule.policy : rule.policy.includes(policy))) throw new Error("unknown policy: " + policy);
    const config: Record<string, string | number> = { policy };
    while (cursor < lines.length && lines[cursor].text.startsWith("And ")) {
      const [, key, numeric] = take(/^And ([a-z_]+) = ((?:0|[1-9][0-9]*)(?:\.[0-9]+)?)$/, "numeric parameter");
      if (!Object.hasOwn(rule.parameters, key)) throw new Error("unknown parameter: " + key);
      if (Object.hasOwn(config, key)) throw new Error("duplicate parameter: " + key);
      const [min, max, integer] = rule.parameters[key];
      const value = Number(numeric);
      if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value)))
        throw new Error("out of range: " + key);
      config[key] = value;
    }
    for (const key of Object.keys(rule.parameters)) if (!Object.hasOwn(config, key)) throw new Error("missing parameter: " + key);
    result[phase] = config;
  }
  for (const phase of Object.keys(rules)) if (!Object.hasOwn(result, phase)) throw new Error("missing phase: " + phase);
  return result;
}
export function compileFeatures(elf: string, goblin: string): StrategyConfig {
  return { elf: compileFeature(elf, "elf"), goblin: compileFeature(goblin, "goblin") } as unknown as StrategyConfig;
}
export function emitTypeScript(config: StrategyConfig): string {
  return 'import type { StrategyConfig } from "../policy.ts";\n\nexport const featureConfig = '
    + JSON.stringify(config, null, 2) + ' as const satisfies StrategyConfig;\n';
}
