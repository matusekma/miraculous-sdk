# Feature challenger v3

Independent dual-side TypeScript search-and-control candidate. Entry point: **bot.ts**. Upload **candidate-upload.zip**, not the results directory. The archive places bot.ts at its root and contains every runtime import below it. Runtime uses only Node's standard library, reads JSONL on stdin, writes only protocol JSONL on stdout, echoes action ticks, and exits on game_over. Diagnostics go only to stderr.

## Implementation

This is a new graph/search, draft, Elf controller and Goblin controller implementation, not a copied Astra/v1 strategy with new weights. Protocol types and the local player-kit audit wrapper were reused from v1. Astra, v1, v2, shared tooling, player-kit files and Git state were not modified.

### Search and budget

* Init builds weighted all-pairs distances using Dijkstra and caches them. Draft rebuilds the affected graphs after optional slow tiles and Elf-only roadblocks. Repeated many-target assignment and draft queries use these exact cached distances instead of rerunning A*.
* Eight farthest-point landmarks provide the ALT bound **max_L |d(L,u)-d(L,goal)|** on the undirected weighted graph. It is admissible and consistent, including after snow weights and roadblocks because those changes precede preprocessing. No geometric or unit-weight heuristic is assumed.
* Elf A* searches add finite nonnegative snapshot risk penalties to the actual road weights. The base landmark bound remains admissible and consistent on these higher-cost edges and when first-hop legality removes choices. A completed search is optimal for that snapshot cost function, not for the adversarial game.
* The default movement feature limits each Elf to **4 candidate goals × 480 settled nodes**. With at most **4 Elves**, this is **7,680 node expansions per tick**. Exhausted searches explicitly report incomplete; their approximate costs are not compared as optimal routes. A legal local cached-distance fallback handles the case where none completes. There is no clock-based/random decision branch.
* Goblin forecast depth is **3**, branching shortlist **4**, and each subsequent layer retains at most **8** nodes per Elf: at most **21 forecast tasks per Elf**, **84** across four Elves. Two deterministic rectangular Hungarian assignments allocate primary chasers, then remaining interceptors. Each assignment is optimal for its own cost matrix; the two-stage strategy is not a joint game-theoretic optimum.
* Graph sizes and unit counts are the site's **400–1500 nodes**, **1–4 Elves**, and at most **32 Goblins**. Full preprocessing stays in the **5000 ms** init/draft windows. Per-tick work is bounded, but operation bounds cannot guarantee wall time under scheduling or garbage-collection stalls.

### Elf

Loadout uses farthest-seeded balanced insertion routes followed by open-route 2-opt. Reverse carrying order puts the planned later gifts first in the sacrifice queue. No optional slow tiles are placed, avoiding both self-slowing and a public clue to private routes. Starts optimize a three-delivery burst, Goblin arrival margin, separation and escape degree.

During play, carrying value, nearest hunter arrival, roadblock detour ratio, local road duration, remaining time, time since cargo progress, and learned pursuit aggression select an explicit mode:

| Mode | Switching condition, in precedence order | Risk / horizon / reversal |
| --- | --- | --- |
| decoy | zero cargo | Separate from loaded teammates and attract pressure |
| sprint | time left ≤ max(100, 1.8 × nearest target distance) | 7 / 12 / 0.5 |
| recover | no cargo change for at least 14 ticks | 10 / 14 / 8; extra recent-node penalties |
| evade | arrival ≤ 9 + min(4, shortest legal road duration / 3) + (2 if cargo ≥ 8, otherwise 0) + 3 × learned aggression; or detour ratio > 1.4 and arrival < 18 | 25 / 22 / 1.5 |
| cruise | otherwise | 12 / 20 / 1 |

The threat model includes committed Goblin transit, destruction timers, opposite-direction road collisions, arrival coincidence, occupied endpoints, and lack of safe onward exits. Loaded Elves choose among reachable delivery candidates with onward-distance and target-continuity terms. A* uses the roadblocked Elf graph; threat arrival uses the Goblin graph, which retains blocked shortcuts.

### Goblin

Draft closes high-traffic shortcuts by recomputing detour benefit after each closure; every accepted closure has an alternate path, preserving connectivity. Weighted coverage starts are refined by local squared-distance minimization.

Movement predicts only from public positions/transit, public score, public timers, public roadblocks/weights and remembered visits. Momentum, recent reversals, revisit counts and possible public delivery events rank bounded future exits. The controller receives an explicit public observation projection: no destinations, carrying lists, ownership, carry counts or private gift records.

Modes: **contain** spreads early coverage; **intercept** applies after tick **25** with committed remaining transit above **1** or public shortcut advantage above **2**; **sweep** responds to at least **3** repeated nodes in the last **10** visited-node observations; **finish** overrides with at most **100** ticks remaining. Mode-specific late/early/duplicate-slot costs affect assignments. One primary chaser per observed Elf is followed by coordinated interception assignments, with assignment inertia, legal opposite-road catches, bounded dwell waits, and local congestion costs.

## Static feature compiler

Author strategy settings in **features/elf.feature** and **features/goblin.feature**. Run **npm run generate**. The strict compiler validates both complete inputs before writing **src/generated/feature-config.ts**, which runtime imports directly. Runtime never opens or parses feature files.

The grammar is deliberately closed, not general Gherkin. Blank lines and indentation are allowed. Each file begins with exactly **Feature: Elf** or **Feature: Goblin**. Every phase in **src/policy.ts** must occur once in a uniquely named scenario, with ordered **Given side is ...**, **When phase is ...**, **Then select ...**, followed by exactly its required numeric **And key = value** parameters. Scenario/parameter order may vary; step order cannot. The named mode phases configure the movement controller, not additional wire-protocol messages.

Policy names identify the one whitelisted implementation for their phase. Parameters directly drive mode thresholds, route costs, draft balance, preprocessing shortlist, forecast breadth/depth and expansion limits. Unknown/missing/duplicate phases, policies, scenario names or parameters; wrong sides; comments/tags/tables/outlines; extra code; signs; exponents; leading zeroes; nonfinite numbers; fractions for integer settings; and values outside the schema ranges are rejected. **src/policy.ts** is the authoritative range schema. Tests reject stale emitted TypeScript and verify changed feature parameters change controller decisions.

## Validation

Environment: **Node 26.13.1**, **TypeScript 7.0.2**, the unchanged Python player kit, local macOS. Source uses Node-24-compatible erasable TypeScript and standard-library APIs; the actual Node 24 single-CPU site sandbox was not run.

From this directory:

~~~sh
npm run generate
npm test
tsc --noEmit --typeRoots /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@types
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/run-match.py bot.ts ../astra/bot.ts --seeds 0-11 --log results/verified-astra/replays > results/verified-astra/transcript.txt 2>&1
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/run-match.py bot.ts ../feature-challenger/bot.ts --seeds 0-11 --log results/verified-v1/replays > results/verified-v1/transcript.txt 2>&1
python3 tools/summarize.py results/verified-astra
python3 tools/summarize.py results/verified-v1
python3 tools/compare-replays.py results/initial-astra/replays results/verified-astra/replays
python3 tools/compare-replays.py results/initial-v1/replays results/verified-v1/replays
python3 tools/package.py
~~~

Create the output folders before redirecting shell output. The initial match commands used the same arguments with initial-astra and initial-v1 folders. Both full suites were repeated without changing runtime code or features: **48/48 replay halves match exactly**, including graph, draft choices, gift ownership, every frame/move and results. Replay comparison deliberately excludes wall-clock timestamp/metadata.

**46 tests pass**, including weighted ALT admissibility/consistency, A* versus Dijkstra and an independent Floyd oracle with penalties, actual landmark pruning, bounded-search failure, first-hop legality, brute-force assignment optimality, connected roadblocks, loadout partition, strict compiler rejection cases, emitted-source freshness, both subprocess JSONL smoke tests, private-field getter traps, mode switches, live feature parameter effects, dwell/transit legality, crossing risk, budget limits and runtime import containment. Typecheck passes; no dependency installation was needed. **npm run typecheck** is equivalent if Node type declarations are available locally.

## Fixed-seed results

Each entry is candidate Elf deliveries / opponent Elf deliveries, two halves per game.

| Seed | Gifts | Versus original Astra | Versus feature-challenger v1 |
| --- | ---: | ---: | ---: |
| 0 | 46 | 27 / 21 | 30 / 23 |
| 1 | 92 | 49 / 44 | 38 / 33 |
| 2 | 64 | 46 / 30 | 47 / 35 |
| 3 | 89 | 52 / 53 | 56 / 46 |
| 4 | 135 | 77 / 77 | 70 / 71 |
| 5 | 89 | 60 / 50 | 65 / 52 |
| 6 | 120 | 82 / 80 | 82 / 75 |
| 7 | 272 | 100 / 104 | 123 / 106 |
| 8 | 187 | 138 / 101 | 137 / 101 |
| 9 | 230 | 166 / 142 | 155 / 150 |
| 10 | 240 | 139 / 141 | 142 / 137 |
| 11 | 230 | 127 / 110 | 127 / 122 |

| Opponent | W / D / L | Game points | Candidate deliveries | Opponent deliveries | Margin |
| --- | --- | --- | --- | --- | --- |
| Original Astra | **8 / 1 / 3** | **8.5 / 12** | **1063 / 1794** | **953 / 1794** | **+110** |
| Feature-challenger v1 | **11 / 0 / 1** | **11 / 12** | **1072 / 1794** | **951 / 1794** | **+121** |

Equal-map normalized margins are exactly **8320199/110243232** against Astra and **7352981/86277312** against v1; their percentage-point approximations are **+7.5471290609477055** and **+8.522496621127928**.

### Timing and faults

Verified runs: the candidate answered **16,515/16,515** observations against Astra and **15,732/15,732** against v1, all with matching integer ticks: **32,247/32,247** total. Both candidate and opponents had **zero** recorded timeouts, malformed replies/actions, wrong move counts, stale/missing ticks, illegal moves, invalid drafts, forced dwell moves, forfeits or stderr output. Repeated initial runs also had zero faults, giving **64,494** candidate actions across all four suites.

| Candidate maximum response | Astra suite | v1 suite | Deadline |
| --- | ---: | ---: | ---: |
| action | **94.63924999727169 ms** | **3.3723749947967008 ms** | 100 ms |
| ready | 533.4829999992508 ms | 533.2876250031404 ms | 5000 ms |
| any draft | 760.6881669998984 ms | 413.51079100422794 ms | 5000 ms |

**Timing warning:** the verified Astra seed-3 Elf process had a **94.63924999727169 ms** receive-time outlier, leaving only **5.36075000272831 ms** below the deadline. The corresponding initial suite's global action maximum was **14.722334002726711 ms**; every other verified candidate process maximum was below **4 ms**. The cause of the outlier is unproven. Do not treat these local measurements or deterministic operation caps as a sandbox timing guarantee.

Evidence: **results/tests.txt**, **results/typecheck.txt**, **results/verified-{astra,v1}/summary.json**, **protocol-audit.json**, **determinism.json**, **transcript.txt** and full **replays/**. Each audit has **48 per-process records** covering both players in **24 halves**. The wrapper subclasses the kit runner in its own process and observes protocol behavior without modifying evaluator files or engine rules.

## Known limits

* Lost Astra seeds **3, 7, 10**, drew seed **4**; lost v1 seed **4**. This suite is only the twelve requested practice seeds, not unseen-seed evidence or proof of tournament strength.
* A* optimizes a static nonnegative risk surrogate. Arrival estimates use shortest-path elapsed time rather than a full time-expanded joint opponent search. Actual route detours, simultaneous multi-Goblin catches, future decisions and destruction schedules can invalidate tactical predictions.
* Four target candidates and 480-node caps can omit the best delivery or force a local fallback. Recovery after 14 ticks without cargo change can activate on a long legitimate trip, not only an actual loop. Cargo losses count as progress.
* Two-stage assignment commits one chaser per observed Elf before assigning interceptors. It does not infer private cargo, so empty decoys can waste hunters. Public score changes can only weakly identify which Elf delivered.
* Reverse carrying order is based on the draft insertion route; later safe starts and evasive replanning can make that sacrifice ordering wrong. No optional snow sacrifices useful barrier opportunities in exchange for speed and secrecy.
* All-pairs caches use quadratic memory and are prepared separately when snow/blocks differ. The site's 512 MB / one-core Node 24 sandbox, unseen maps and scheduler variance remain unverified. The near-deadline local outlier is unresolved.

No commit, push, promotion, shared-bot replacement or site upload was performed.
