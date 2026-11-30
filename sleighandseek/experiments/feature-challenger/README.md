# Feature challenger

Self-contained dual-side TypeScript candidate. Entry point: `bot.ts`. Node 24 or newer runs it directly; runtime imports use only Node standard-library APIs and files below this directory. No feature file is read at runtime.

## Strategy source and compilation

`features/elf.feature` and `features/goblin.feature` select policies and numeric parameters. Run `npm run generate` after changing them. The strict compiler in `tools/compiler.ts` emits `src/generated/feature-config.ts`, imported by `src/strategy.ts`. Tests reject stale generated output.

The grammar permits blank lines and indentation, then exactly:

`Feature: Elf` or `Feature: Goblin`

For every required phase, one uniquely named scenario containing these ordered steps:


defining form:

~~~text
Scenario: A unique alphanumeric name with spaces or hyphens
Given side is elf
When phase is movement
Then select temporal-evasion
And risk = 18
And horizon = 24
And reversal = 2
~~~

Elf requires `loadout`, `slow_tiles`, `elf_starts`, and `movement`. Goblin requires `goblin_setup` and `movement`. Scenario order and parameter order may vary, but each scenario's Given/When/Then order cannot. Headers, sides, phase names, policy names, and parameter names are case-sensitive. Unknown text, comments, tags, tables, outlines, code, duplicate scenarios/phases/parameters, absent phases/parameters, negative numbers, exponent notation, nonfinite values, and out-of-range values fail compilation. Compilation validates both inputs completely before writing output.

| Phase | Accepted policies | Required parameters |
| --- | --- | --- |
| Elf loadout | clustered-routes, round-robin | none |
| Elf slow_tiles | secret-clear, protected-spine | none |
| Elf elf_starts | burst-safe, distance-safe | safety: 0–2 |
| Elf movement | temporal-evasion, local-evasion | risk: 0–100; horizon: integer 1–100; reversal: 0–30 |
| Goblin goblin_setup | shortcut-control, traffic-control | none |
| Goblin movement | timed-interception, centrality-pursuit | exits: integer 1–8; crowd: 0–30 |

Policies dispatch different implementations, not a metadata list. The local-evasion and centrality-pursuit alternatives retain the copied Astra baseline for explicit feature-selectable comparison. Elf movement parameters control temporal-evasion; the baseline local-evasion alternative retains its original fixed weights. Goblin movement parameters control timed-interception; centrality-pursuit retains its original fixed weights.

## Selected policies

**Elf:** cluster gifts into compact delivery routes and reverse the carrying order so distant gifts are sacrificed before imminent deliveries. Place no optional slow tiles: preserve travel speed and reveal no private delivery spine through a public snow pattern. After seeing blocks and Goblin starts, evaluate a three-delivery burst, safety, crowding, and escape degree. During play, use the actual snow-weighted Elf graph with roadblocks removed, while threat arrival times use the Goblin graph including blocked shortcuts. Penalize time-to-interception, opposite-road crossings, occupied endpoints, and exits with no safe onward option. Empty Elves move away from loaded teammates toward Goblin pressure.

**Goblin:** apply the opponent's public slow tiles, close high-value cheap shortcuts, and recompute detour benefit after every closure while maintaining connectivity. Choose deterministic graph-coverage starts. Predict Elf endpoints and one/two-hop exits on the Elf-only pruned graph, then assign Goblins by arrival timing, intercept feasibility, and per-Elf crowd cost. Traverse blocks legally on the Goblin graph; catch oncoming Elves directly and wait only within the dwell limit. No destination or ownership information is used.

## Verification commands

Run from this directory:

~~~sh
npm run generate
npm test
tsc --noEmit --typeRoots /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@types
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/run-match.py bot.ts ../astra/bot.ts --seeds 0-11 --log results/verified/replays > results/verified/transcript.txt 2>&1
~~~

The typecheck used globally installed TypeScript 7.0.2 and existing Node typings; no dependency installation or shared-path writes were needed. With local development dependencies installed, `npm run typecheck` is equivalent. Runtime testing used Node 26.13.1 and the unchanged player kit. The audit tool imports the kit's runner and game loop without altering their files or execution rules; it observes replies, rejected drafts, tick faults, illegal targets, and forced dwell moves.

All **36 tests pass**, including both JSONL protocol smoke tests, static compilation, 23 invalid compiler inputs, policy dispatch/behavior changes, public-only Goblin behavior, snow weights, connected roadblocks, legal move order, inert transit, and opposite-road evasion. Typecheck passes. The fixed-seed match was run twice without changing bot code or features. All 24 halves' frame states, moves, and results match exactly across runs.

## Fixed-seed results versus Astra

| Seed | Challenger as Elf | Astra as Elf | Gifts | Winner |
| --- | ---: | ---: | ---: | --- |
| 0 | 26 | 31 | 46 | Astra |
| 1 | 48 | 42 | 92 | Challenger |
| 2 | 38 | 42 | 64 | Astra |
| 3 | 58 | 54 | 89 | Challenger |
| 4 | 79 | 73 | 135 | Challenger |
| 5 | 62 | 50 | 89 | Challenger |
| 6 | 86 | 83 | 120 | Challenger |
| 7 | 127 | 148 | 272 | Astra |
| 8 | 140 | 117 | 187 | Challenger |
| 9 | 171 | 160 | 230 | Challenger |
| 10 | 154 | 144 | 240 | Challenger |
| 11 | 124 | 101 | 230 | Challenger |

**9 wins, 0 draws, 3 losses: 9/12 game points.** Total Elf deliveries: **1113/1794** versus **1045/1794**, a **+68** gift margin. Map-equal normalized margin: exactly **52161997/1653648480**, or approximately **+3.1543582346 percentage points**.

Verified protocol audit: each bot answered **16,651 observations with 16,651 matching action ticks**. Both had **zero** timeouts, stale ticks, missing ticks, malformed replies/actions, wrong move counts, illegal targets, rejected draft choices, forced dwell moves, forfeits, or stderr lines. Challenger's largest observed action response was **15.1337499992 ms**, below the **100 ms** deadline. Largest startup response: **462.2162910018 ms**; largest draft response: **673.9800840005 ms**, below the **5000 ms** deadline. These are local wall-clock observations, not sandbox guarantees.

Canonical evidence:

- `results/verified/summary.json`: exact scores and aggregated protocol evidence.
- `results/verified/protocol-audit.json`: 48 per-process records covering both players in 24 halves.
- `results/verified/transcript.txt`: player-kit match output.
- `results/verified/replays/`: 24 complete replay logs.

## Limitations

Lost seed 0 (one-Elf grid), seed 2 (one-Elf spatial), and seed 7 (three-Elf walls). The threat model uses shortest-path time estimates rather than joint adversarial search; it can over-avoid routes and does not guarantee avoiding every catch. Hidden destinations remain inferable from movement, although the optional snow pattern reveals none. Goblins predict short exits, not exact private destinations or cargo; empty decoys can waste pursuit effort, and surplus unassigned Goblins use a legal neighbor fallback. Omitting snow sacrifices potentially useful barriers. Dense graphs incur all-pairs preprocessing; this local suite did not test every map or the site's single-CPU sandbox. Broader unseen-seed and sandbox validation remains before promotion. No shared/Astra files changed, and nothing was committed or pushed.
