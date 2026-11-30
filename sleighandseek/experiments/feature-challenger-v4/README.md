# Feature challenger v4

Self-contained dual-side candidate at **sleighandseek/experiments/feature-challenger-v4/bot.ts**. Upload artifact: **candidate-upload.zip**, with **bot.ts at ZIP root**. Nothing was uploaded, committed, or pushed.

## Acceptance

The requested **fixed seeds 0–11** target is met: **10 wins, 0 draws, 2 losses; 971 versus 880 Elf deliveries, +91**, on **two identical final-source runs**. The requirement was at least 9 wins, no more than 2 losses, and at least +60 deliveries. All **24 replay halves** match after removing only the recording timestamp; all **48 player action-stream hashes** match. Runtime and feature source hashes match the current candidate for both repetitions and all subsequent comparison runs.

Exploration stopped after **2 materially distinct tested variants**, because the target was reached; the 12-variant fallback limit was not needed. This is not a claim of global optimality or proof against every opponent.

## Complete experiment table

Every row is 12 complete games / 24 halves, using the unchanged player-kit rules and deadlines. W/D/L are determined by Elf deliveries. Margin is total candidate deliveries minus opponent deliveries, not destroyed gifts.

| Run | Opponent | Seeds | Strategy change / purpose | W / D / L | Elf deliveries | Margin |
| --- | --- | --- | --- | --- | --- | --- |
| 01-all-goal-isolation | v3 | 0–11 | Replace four-goal A* shortlist with one bounded all-goal cost search; sacrifice isolated cargo before dense cargo | 5 / 1 / 6 | 879 / 880 | −1 |
| 02-finite-loss | v3 | 0–11 | Price catches as a limited cargo loss, rather than effectively prohibiting useful delivery breakthroughs | 10 / 0 / 2 | 971 / 880 | +91 |
| verified-v3-1 | v3 | 0–11 | Final source, acceptance repetition 1 | 10 / 0 / 2 | 971 / 880 | +91 |
| verified-v3-2 | v3 | 0–11 | Identical final source, acceptance repetition 2 | 10 / 0 / 2 | 971 / 880 | +91 |
| verified-v2 | v2 | 0–11 | Cross-opponent check; no further tuning | 9 / 0 / 3 | 1065 / 964 | +101 |
| verified-astra | Original Astra | 0–11 | Cross-opponent check; no further tuning | 10 / 0 / 2 | 1099 / 953 | +146 |
| unseen-v3 | v3 | 12–23 | One held-out suite, selected only after final source was frozen | 8 / 0 / 4 | 1113 / 1034 | +79 |

Variant 01 used risk values **12 / 25 / 7 / 10** for cruise / evade / sprint / recover, and opposite-road loss **150**. Variant 02 uses **6 / 10 / 4 / 6** and loss **30**. Both use isolation weight **0.35** and all-goal expansion cap **1500**. The main difference is a deliberate change in loss economics: accept some one-gift catches instead of wasting much more delivery time. Variant 01 combined routing and cargo-order changes, so their individual contributions were not isolated.

Between exploration and final verification, unused experimental switches were removed. No active strategy or decision changed; the 971/880 result survived both complete final-source repetitions. The archived experimental snapshots retain the original exploration source. Time-expanded joint search, new snow barriers, and new Goblin models were not player-kit tested or claimed: acceptance was reached before those additional experiments were necessary.

### Fixed-corpus per-seed deliveries

Each score is **v4 Elf / opponent Elf**. The v3 column is identical in both final runs. Each fixed corpus has **1794 gifts**.

| Seed | Gifts | v3 | v2 | Astra |
| --- | ---: | ---: | ---: | ---: |
| 0 | 46 | 27 / 24 | 30 / 22 | 19 / 21 |
| 1 | 92 | 38 / 30 | 43 / 33 | 45 / 44 |
| 2 | 64 | 24 / 27 | 37 / 33 | 45 / 30 |
| 3 | 89 | 52 / 49 | 53 / 47 | 59 / 53 |
| 4 | 135 | 77 / 74 | 50 / 67 | 69 / 77 |
| 5 | 89 | 40 / 50 | 69 / 50 | 62 / 50 |
| 6 | 120 | 79 / 76 | 86 / 67 | 86 / 80 |
| 7 | 272 | 98 / 80 | 105 / 113 | 138 / 104 |
| 8 | 187 | 108 / 100 | 145 / 99 | 128 / 101 |
| 9 | 230 | 157 / 137 | 157 / 155 | 170 / 142 |
| 10 | 240 | 141 / 124 | 147 / 153 | 154 / 141 |
| 11 | 230 | 130 / 109 | 143 / 125 | 124 / 110 |

### Held-out evidence: not the acceptance corpus

Seeds **12–23** were not used to choose parameters, routes, or policies. They were evaluated once after freezing the final source, with no subsequent strategy adjustment. **8/0/4, +79** is encouraging but **does not satisfy the fixed-corpus 9-win / at-most-2-loss threshold**. Twelve held-out maps and one opponent are limited evidence, not tournament assurance.

| Seed | Gifts | v4 / v3 |
| --- | ---: | ---: |
| 12 | 75 | 41 / 35 |
| 13 | 73 | 18 / 19 |
| 14 | 39 | 19 / 18 |
| 15 | 134 | 88 / 83 |
| 16 | 137 | 76 / 64 |
| 17 | 149 | 93 / 99 |
| 18 | 173 | 117 / 93 |
| 19 | 151 | 91 / 75 |
| 20 | 167 | 87 / 89 |
| 21 | 231 | 137 / 130 |
| 22 | 304 | 150 / 131 |
| 23 | 292 | 196 / 198 |

## Strategy and provenance

This is an independent package **derived from v3**, not a claim of a clean-room rewrite. It retains v3's JSONL runner, strict feature pipeline, weighted graph preprocessing, draft partitioning, safe starts, mode switching and Goblin controller. Only files beneath the v4 directory were written. v1, v2, v3, Astra, shared tooling, player-kit engine, evaluator files, CI and Git state were not modified.

Inspected the attached rules, protocol, sandbox limits, player-kit README/SPEC, TypeScript starter, engine movement/collision/delivery order, v3 source/tests/results, v2 loss-budget/gate strategies and validation, and Astra strategy/validation before implementation.

### Elf

* **Assignment and sacrifice:** balanced insertion routes plus open-route 2-opt assign compact gift sets across all Elves. Cargo order then sacrifices the hardest outliers first. For each gift, value = nearest other assigned destination distance + **0.35 × mean distance** to other assigned destinations. Descending value defines the loss queue. A zero sacrifice setting retains reverse-route ordering.
* **Start and terrain:** evaluate a three-delivery opening burst after public roadblocks, Goblin starts and slow tiles are known. Penalize dangerous and crowded starts; never start at any gift destination. Do not place optional slow tiles, preserving travel speed and not publishing route hints. The Elf graph removes blocked roads; the hunter graph keeps those shortcuts and applies public slow weights.
* **All-goal routing:** for each movable loaded Elf, run one Dijkstra search over actual road weights plus finite nonnegative snapshot threat penalties. Compare **every carried destination**, not only four geometric or nearest targets. Reuse the same settled tree across goals. Select by risk cost, onward delivery distance and target persistence.
* **Bounded work:** at most **1500 settled nodes per Elf**, **6000 per tick** for four Elves. A truncated tree exposes only settled distances as finite, so an unfinished tentative route is never reported as optimal. Legal local fallback remains available. Gift ranking is quadratic in that Elf's cargo; the 1500-node / 600-gift stress test exercises this too.
* **Finite catch economics:** opposite-road collision adds **30**; an occupied destination endpoint or arrival coincidence within one tick adds **18**. The inherited near-arrival penalty is **25** for a gap up to three ticks, and arrival at the source within one tick adds **30**. These are finite surrogate costs, not exact expected gift counts; multiple terms can add. Busy Goblins impose no immediate crossing penalty.
* **Modes:** empty Elves separate from loaded teammates and attract pursuit; loaded Elves switch among cruise, evade, sprint and loop recovery using cargo, clock, hunter arrival, roadblock detour, terrain, stalled progress and remembered pursuit aggression. Cruise/evade/sprint/recover risk weights are **6/10/4/6**, horizons **20/22/12/14**, reversal penalties **1/1.5/0.5/8**. Endgame starts at **100** remaining ticks or **1.8 × nearest delivery travel**, whichever is larger. Recovery starts after **14 ticks** without cargo-count change.

The retained **adaptive-landmark** alternative is explicitly selectable and unit-tested, with eight farthest-point ALT landmarks. It uses an admissible weighted lower bound and finite nonnegative penalties. **The final policy is all-goal, not ALT**: one many-target tree is the better fit for this decision. Exact cached graph distances and landmarks are prepared in init/draft, before observations.

### Goblin

The v3 Goblin controller is retained unchanged. Connected high-traffic shortcut blocks and weighted coverage starts restrict Elf travel. Public transit, heading, visits, clock and score events form a bounded **depth-3 / breadth-4** forecast. Two rectangular Hungarian assignments reserve primary chasers and distribute remaining hunters across predicted interception slots. Contain/intercept/sweep/finish modes change timing and crowd penalties. Immediate opposite-road catches take precedence, destruction timers are respected, and waits never exceed the remaining dwell allowance.

Goblin receives an explicit public-only projection. It never reads gift destinations, carrying arrays, ownership, carry counts or private gift records. Getter-trap tests verify both construction and movement. It does not infer every empty decoy and can waste hunters on one.

## Static feature pipeline

**features/elf.feature** and **features/goblin.feature** are the strategy source. Run **npm run generate** to compile them into **src/generated/feature-config.ts**, imported by runtime. Runtime never reads files or parses feature text; Node's only runtime API is **node:readline**.

The closed grammar requires the matching Feature header, unique Scenario names, ordered Given/When/Then steps, one occurrence of every phase, exact whitelisted policy names, and all required numeric parameters. It rejects unknown text, missing/duplicate phases or parameters, wrong sides, comments, tags, code, signs, exponents, leading zeros, nonfinite values, fractional integer settings and out-of-range values. Both complete files validate before generated output is written. **src/policy.ts** defines every range.

The compiler now supports an explicit closed policy choice for Elf movement: **all-goal** or **adaptive-landmark**. This choice dispatches different live search implementations; it is not decorative metadata. The **candidates** setting applies only to adaptive-landmark; **expansions** caps each search. **sacrifice** and **loss** directly control cargo ordering and movement costs. All other whitelisted phases configure their one implementation and mode thresholds. Unit tests prove freshness, dispatch, every numeric boundary, and actual effects on decisions.

## Validation and timing

**56 Node tests pass**, including both subprocess JSONL smoke tests, action tick echo and ordering, clean game-over exit, legal transit/dwell behavior, public-only Goblin getter traps, weighted ALT admissibility/consistency, A* and all-goal cost equivalence, independent Floyd checks, truncated-search safety, connected roadblocks, cargo isolation/partition, exhaustive small assignment optimality, numeric boundary rejection, generated-source freshness and runtime import containment. Typecheck passes with existing Node typings; no dependencies were installed. The extracted archive also passes all **56 Node tests** and typecheck. **5 focused Python packaging tests** verify root entry and site limits, member hashes against current source, runtime import closure, evaluator/replay exclusion, and fresh compilation inside the extracted package.

Final-source suites produced **67,325 observations and 67,325 matching action ticks**. Including both exploratory variants: **94,476 / 94,476**. Candidate and opponents had **zero recorded timeouts, malformed replies/actions, illegal moves, invalid drafts, forced dwell moves, forfeits or stderr output** in all seven suites. Action hashes and replay equality are checked separately from wall-clock timing.

| Final-source suite | Candidate actions | Maximum action ms | Maximum ready ms | Maximum draft ms |
| --- | ---: | ---: | ---: | ---: |
| verified-v3-1 | 13267 | 20.07249999587657 | 529.3315000017174 | 408.9134159949026 |
| verified-v3-2 | 13267 | 5.697583997971378 | 503.832540998701 | 382.64975000492996 |
| verified-v2 | 13431 | 6.177832998218946 | 571.3489579939051 | 398.5059580008965 |
| verified-astra | 14821 | 5.836916003318038 | 694.7181659998023 | 735.9354169966537 |
| unseen-v3 | 12539 | 7.380082999588922 | 485.61599999811733 | 372.51454199576983 |

**No measured action response was at or above 90 ms**, for either player in any suite. The maximum candidate action was **20.07249999587657 ms**, versus the **100 ms** limit. The auditor records every response at or above 90 ms, with seed, side and tick, in protocol-audit.json and the aggregate acceptance.json; the warning list is empty.

The synthetic **1500-node / 4-Elf / 32-Goblin / 600-gift** stress test ran 100 observation batches per side: maximum direct strategy time **8.825917000000004 ms Elf**, **2.0352080000000115 ms Goblin**, resident memory **168633680 bytes**. This is direct local strategy timing, not JSONL receive-time or site CPU profiling. Startup and each draft stayed below 5000 ms. Environment: **Node 26.13.1**, local macOS; site **Node 24 / 1 CPU / 512 MB** was not executed. Scheduler and garbage-collection variance remain a timing risk despite comfortable observed margins.

## Commands executed

From this directory, with output folders created by experiment.py:

~~~sh
npm run generate
npm test > results/tests.txt 2>&1
tsc --noEmit --typeRoots /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@types > results/typecheck.txt 2>&1
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py 01-all-goal-isolation
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py 02-finite-loss
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py verified-v3-1
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py verified-v3-2
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py verified-v2 feature-challenger-v2
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py verified-astra astra
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/experiment.py unseen-v3 feature-challenger-v3 12-23
PYTHONDONTWRITEBYTECODE=1 python3 tools/verify-results.py > results/verification.txt
PYTHONDONTWRITEBYTECODE=1 python3 tools/package.py > results/package.txt
PYTHONDONTWRITEBYTECODE=1 python3 tools/test-package.py > results/package-tests.txt 2>&1
(cd results/upload-smoke && npm test > ../archive-tests.txt 2>&1 && tsc --noEmit --typeRoots /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@types > ../archive-typecheck.txt 2>&1)
~~~

The first two commands in the experiment sequence ran their respective archived sources, not the final source twice. Each run's **command.json**, **source.zip**, **source-manifest.json**, **transcript.txt**, **protocol-audit.json**, **summary.json**, and full **replays/** remain under results/RUN/. experiment.py generates features, snapshots source, invokes the local audit wrapper around the unchanged player kit with fixed seeds, and checks source stability. Defaults: v3, seeds 0–11. Later comparison runs also retain before/after-verified opponent source manifests.

Packaging includes the root entry, every runtime file, feature sources, compiler/generator and Node tests; excludes results, replays, opponents and evaluator wrappers. It verifies archive size/count limits, import closure, and fresh extracted-package JSONL smoke tests for **both sides**. See **results/package-manifest.json** for the exact ZIP SHA-256 and member hashes. Do not upload the entire experiment directory with its replay evidence.

## Known limits

* Fixed seeds 0–11 were used during development. Losses remain on v3 seeds **2, 5**, v2 seeds **4, 7, 10**, and Astra seeds **0, 4**. Held-out v3 losses are **13, 17, 20, 23**.
* Snapshot risk uses shortest-path elapsed estimates, not a joint time-expanded adversarial solver. Goblins can make simultaneous catches or change direction after the prediction. Finite penalties deliberately trade some cargo for delivery progress; they can be too permissive for the final few gifts.
* Unchanged Goblin forecasting and assignment remain heuristic; empty decoys can attract wasted pursuit. Hungarian assignments optimize their cost matrices, not the full game.
* Optional slow barriers are forgone. Cargo isolation is computed before roadblocks and may sacrifice a gift that later becomes easy. Recovery may trigger on a legitimate long trip, and gift losses reset its progress timer.
* The 6000-settled-node cap bounds graph work, not operating-system delays. Other permitted feature settings, larger non-site graphs, Node 24 sandbox timing and the actual tournament remain unverified.

No blocker remains for the requested fixed-corpus acceptance. No promotion or site upload was performed.
