export const grammar = {
  elf: {
    loadout: { policy: "balanced-insertion", parameters: { balance: [0, 2, false], sacrifice: [0, 2, false] } },
    slow_tiles: { policy: "concealed-clear", parameters: {} },
    elf_starts: { policy: "safe-burst", parameters: { safety: [0, 2, false] } },
    movement: { policy: ["adaptive-landmark", "all-goal"], parameters: {
      threat: [1, 30, true], heavy: [1, 100, true], endgame: [10, 300, true],
      stalled: [2, 100, true], candidates: [1, 8, true], expansions: [32, 2000, true], loss: [0, 200, false] } },
    cruise: { policy: "deliver", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } },
    evade: { policy: "preserve", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } },
    sprint: { policy: "cash-out", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } },
    recover: { policy: "break-loop", parameters: { risk: [0, 100, false], horizon: [1, 80, true], reversal: [0, 20, false] } }
  },
  goblin: {
    goblin_setup: { policy: "detour-cover", parameters: { shortlist: [20, 160, true] } },
    movement: { policy: ["public-assignment", "public-empty-assignment"], parameters: { exits: [2, 6, true], depth: [1, 3, true],
      endgame: [10, 300, true], loop: [1, 10, true], inertia: [0, 10, false], max_empty_elves: [0, 4, true] } },
    contain: { policy: "spread", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } },
    intercept: { policy: "cut-off", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } },
    sweep: { policy: "follow-loop", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } },
    finish: { policy: "close-in", parameters: { late: [0, 5, false], early: [0, 3, false], crowd: [0, 15, false] } }
  }
} as const;

type Rule = { readonly policy: string | readonly string[]; readonly parameters: object };
type CompiledRule<T extends Rule> = { policy: T["policy"] extends readonly string[] ? T["policy"][number] : T["policy"] } & { [K in keyof T["parameters"]]: number };
export type StrategyConfig = {
  [S in keyof typeof grammar]: { [P in keyof typeof grammar[S]]:
    typeof grammar[S][P] extends Rule ? CompiledRule<typeof grammar[S][P]> : never }
};
export type ElfMode = "cruise" | "evade" | "sprint" | "recover" | "decoy";
export type GoblinMode = "contain" | "intercept" | "sweep" | "finish";
