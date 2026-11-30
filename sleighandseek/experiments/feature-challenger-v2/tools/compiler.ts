import type { Config } from "../src/policy.ts";

type Bound = readonly [number, number, boolean?];
interface Rule { selection: string; binding: string; module: "draft" | "movement"; parameters: Record<string, Bound>; }
export const grammar: Record<"elf" | "goblin", Record<string, Rule>> = {
  elf: {
    loadout: { selection: "bisected-cargo", binding: "bisectedCargo", module: "draft",
      parameters: { remoteness: [0, 2] } },
    slow_tiles: { selection: "clear-roads", binding: "clearRoads", module: "draft", parameters: {} },
    elf_starts: { selection: "prefix-race", binding: "prefixRace", module: "draft",
      parameters: { depth: [1, 10, true], safety: [0, 3], burst: [0, 3], spacing: [1, 40] } },
    movement: { selection: "loss-budget", binding: "lossBudget", module: "movement",
      parameters: { loss: [0, 200], risk: [0.1, 100], reaction: [0.1, 30], horizon: [1, 100], reversal: [0, 40],
        onward: [0, 2], persistence: [0.1, 1], escape: [0, 100] } }
  },
  goblin: {
    goblin_setup: { selection: "cumulative-cuts", binding: "cumulativeCuts", module: "draft",
      parameters: { candidates: [1, 300, true], samples: [1, 64, true], traffic: [0, 2], repeat: [0, 5] } },
    movement: { selection: "gate-swarm", binding: "gateSwarm", module: "movement",
      parameters: { horizon: [1, 100], beam: [1, 100, true], crowd: [0.1, 50], lateness: [0, 10],
        early: [0, 10], travel: [0, 10], forward: [0, 10], visits: [0, 10], certainty: [0, 100], decay: [0, 2], containment_elves: [0, 4, true] } }
  }
};

export function compileFeature(source: string, side: "elf" | "goblin"): Record<string, Record<string, string | number>> {
  const lines = source.split(/\r?\n/).map((text, index) => ({ text: text.trim(), line: index + 1 })).filter(l => l.text);
  let index = 0;
  const requireLine = (pattern: RegExp, expected: string): RegExpMatchArray => {
    const line = lines[index++], match = line?.text.match(pattern);
    if (!match) throw new Error(side + ":" + (line?.line ?? "EOF") + ": expected " + expected);
    return match;
  };
  requireLine(new RegExp("^Feature: " + (side === "elf" ? "Elf" : "Goblin") + "$"), "matching Feature header");
  const result: Record<string, Record<string, string | number>> = {};
  const names = new Set<string>();
  while (index < lines.length) {
    const name = requireLine(/^Scenario: ([A-Za-z][A-Za-z0-9 -]{0,100})$/, "Scenario name")[1];
    if (names.has(name)) throw new Error("duplicate Scenario " + name);
    names.add(name);
    requireLine(new RegExp("^Given side is " + side + "$"), "matching Given side");
    const phase = requireLine(/^When phase is ([a-z_]+)$/, "When phase")[1];
    if (!Object.hasOwn(grammar[side], phase)) throw new Error("unknown phase " + phase);
    if (Object.hasOwn(result, phase)) throw new Error("duplicate phase " + phase);
    const rule = grammar[side][phase];
    const selection = requireLine(/^Then select ([a-z-]+)$/, "Then selection")[1];
    if (selection !== rule.selection) throw new Error("unknown selection " + selection);
    const config: Record<string, string | number> = { policy: selection };
    while (index < lines.length && lines[index].text.startsWith("And ")) {
      const match = requireLine(/^And ([a-z_]+) = (0|[1-9][0-9]*)(\.[0-9]+)?$/, "plain nonnegative numeric parameter");
      const key = match[1], value = Number(match[2] + (match[3] ?? ""));
      if (!Object.hasOwn(rule.parameters, key)) throw new Error("unknown parameter " + key);
      if (Object.hasOwn(config, key)) throw new Error("duplicate parameter " + key);
      const [min, max, integer] = rule.parameters[key];
      if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value)))
        throw new Error("parameter out of range " + key);
      config[key] = value;
    }
    for (const key of Object.keys(rule.parameters)) if (!Object.hasOwn(config, key)) throw new Error("missing parameter " + key);
    result[phase] = config;
  }
  for (const phase of Object.keys(grammar[side])) if (!Object.hasOwn(result, phase)) throw new Error("missing phase " + phase);
  return result;
}

export function compileFeatures(elf: string, goblin: string): Config {
  return { elf: compileFeature(elf, "elf"), goblin: compileFeature(goblin, "goblin") } as unknown as Config;
}

export function emitTypeScript(config: Config): string {
  const imports: string[] = ['import type { Config } from "../policy.ts";'];
  const policies: Record<string, Record<string, string>> = {};
  for (const side of ["elf", "goblin"] as const) {
    policies[side] = {};
    for (const [phase, rule] of Object.entries(grammar[side])) {
      if ((config[side] as unknown as Record<string, { policy: string }>)[phase].policy !== rule.selection)
        throw new Error("unvalidated selection");
      imports.push('import { ' + rule.binding + ' } from "../' + rule.module + '.ts";');
      policies[side][phase] = rule.binding;
    }
  }
  return imports.join("\n") + "\n\nexport const featureConfig = " + JSON.stringify(config, null, 2)
    + " as const satisfies Config;\n\nexport const policies = {\n"
    + Object.entries(policies).map(([side, phases]) => "  " + side + ": { "
      + Object.entries(phases).map(([phase, binding]) => phase + ": " + binding).join(", ") + " }").join(",\n") + "\n};\n";
}
