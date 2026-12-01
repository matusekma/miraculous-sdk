type ParameterRange = readonly [number, number, boolean];
type StandardRule = { readonly policy: string | readonly string[]; readonly parameters: Record<string, ParameterRange> };
type SelectorRuleDefinition = { readonly selector: { readonly metrics: Record<string, ParameterRange>; readonly modes: Record<string, readonly string[]> } };
type Rule = StandardRule | SelectorRuleDefinition;

export const grammar = {
  elf: {
    loadout: { policy: "balanced-insertion", parameters: { balance: [0, 2, false], sacrifice: [0, 2, false] } },
    slow_tiles: { policy: "concealed-clear", parameters: {} },
    elf_starts: { policy: ["safe-burst", "safe-region", "adaptive-start"], parameters: { safety: [0, 2, false], territory: [0, 20, false], team_min: [1, 32, true], team_max: [1, 32, true], territory_gain: [0, 100000, true], territory_cost: [0, 100000, false] } },
    routing: { policy: ["timed-budget", "finite-loss-breakthrough"], parameters: { catch: [0, 100, false], horizon: [1, 40, true], slack: [0, 3, false], escape: [0, 40, true], trap: [0, 10, false] } },
    movement: { policy: "mode-routing", parameters: { candidates: [1, 8, true], expansions: [32, 2000, true], loss: [0, 200, false] } },
    mode_selector: { selector: { metrics: {
      cargo: [0, 100000, true], remaining: [0, 100000, false], goal_time_ratio: [0, 100000, false],
      stalled: [0, 100000, true], threat_margin: [-100000, 100000, false], danger: [0, 100000, false], detour: [0, 100000, false]
    }, modes: {
      decoy: ["decoy-separation"], cruise: ["catch-budget", "all-goal", "adaptive-landmark"],
      evade: ["catch-budget", "all-goal", "adaptive-landmark"], sprint: ["catch-budget", "all-goal", "adaptive-landmark"],
      recover: ["catch-budget", "all-goal", "adaptive-landmark"]
    } } },
    cruise: { policy: "deliver", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } },
    evade: { policy: "preserve", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } },
    sprint: { policy: "cash-out", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } },
    recover: { policy: "break-loop", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } }
  },
  goblin: {
    goblin_setup: { policy: "detour-cover", parameters: { shortlist: [20, 160, true] } },
    inference: { policy: ["node-evidence", "node-and-crossing-evidence"], parameters: {} },
    territory: { policy: "weighted-cut", parameters: { passes: [1, 3, true], solo_ahead: [1, 8, false], ahead: [1, 8, false], ahead_span: [1, 32, true], proximity: [1, 100, true], catch: [100, 100000, false], approach: [0, 1, false] } },
    movement: { policy: "mode-routing", parameters: { exits: [2, 6, true], depth: [1, 3, true], inertia: [0, 10, false], max_empty_elves: [0, 4, true] } },
    mode_selector: { selector: { metrics: {
      remaining: [0, 100000, true], repetitions: [0, 100000, true], commitment: [0, 100000, false],
      shortcut: [-100000, 100000, false], elapsed: [0, 100000, true]
    }, modes: {
      contain: ["public-assignment", "public-empty-assignment", "territory-assignment"],
      intercept: ["public-assignment", "public-empty-assignment", "territory-assignment"],
      sweep: ["public-assignment", "public-empty-assignment", "territory-assignment"],
      finish: ["public-assignment", "public-empty-assignment", "territory-assignment"]
    } } },
    contain: { policy: "spread", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } },
    intercept: { policy: "cut-off", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } },
    sweep: { policy: "follow-loop", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } },
    finish: { policy: "close-in", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } }
  }
} as const;

type CompiledRule<T extends StandardRule> = { policy: T["policy"] extends readonly string[] ? T["policy"][number] : T["policy"] } & { [K in keyof T["parameters"]]: number };
type StandardConfig<S extends keyof typeof grammar> = {
  [P in Exclude<keyof typeof grammar[S], "mode_selector">]:
    typeof grammar[S][P] extends StandardRule ? CompiledRule<typeof grammar[S][P]> : never
};

export type Comparison = "=" | "<=" | ">=";
export interface SelectorCondition<Metric extends string> { metric: Metric; comparison: Comparison; value: number; }
export interface ModeSelectorRule<Mode extends string, Algorithm extends string, Metric extends string> {
  mode: Mode;
  algorithm: Algorithm;
  priority: number;
  conditions: SelectorCondition<Metric>[];
  fallback: boolean;
}

export type ElfMode = "cruise" | "evade" | "sprint" | "recover" | "decoy";
export type ElfAlgorithm = "decoy-separation" | "catch-budget" | "all-goal" | "adaptive-landmark";
export type ElfMetric = keyof typeof grammar.elf.mode_selector.selector.metrics;
export type ElfModeSelectorRule = ModeSelectorRule<ElfMode, ElfAlgorithm, ElfMetric>;
export type GoblinMode = "contain" | "intercept" | "sweep" | "finish";
export type GoblinAlgorithm = "public-assignment" | "public-empty-assignment" | "territory-assignment";
export type GoblinMetric = keyof typeof grammar.goblin.mode_selector.selector.metrics;
export type GoblinModeSelectorRule = ModeSelectorRule<GoblinMode, GoblinAlgorithm, GoblinMetric>;

export type StrategyConfig = {
  elf: StandardConfig<"elf"> & { mode_selector: ElfModeSelectorRule[] };
  goblin: StandardConfig<"goblin"> & { mode_selector: GoblinModeSelectorRule[] };
};

export function selectMode<Mode extends string, Algorithm extends string, Metric extends string>(
  metrics: Record<Metric, number>, rules: readonly ModeSelectorRule<Mode, Algorithm, Metric>[]
): ModeSelectorRule<Mode, Algorithm, Metric> {
  const selected = rules.find(rule => rule.fallback || rule.conditions.every(condition => {
    const value = metrics[condition.metric];
    return condition.comparison === "=" ? value === condition.value
      : condition.comparison === "<=" ? value <= condition.value : value >= condition.value;
  }));
  if (!selected) throw new Error("mode selector has no matching fallback");
  return selected;
}
