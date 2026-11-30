# Kit Fox

A standalone, dual-side **Node 24 TypeScript bot**, based on the supplied kit-aligned plan, corrected against the official engine and tuned against existing experiments.

- **Entry:** `experiments/kit-fox/bot.ts`
- **Upload:** `experiments/kit-fox/kit-fox-upload.zip` — select TypeScript, entry `bot.ts`.
- **Plan review:** [PLAN.md](PLAN.md)
- No runtime packages, build step, network access or filesystem access.
- Existing experiments, official rules, player kit and shared evaluation code were not changed. Nothing was uploaded, committed, pushed or promoted.

## Results

Every row is complete **side-swapped games**, not just favorable Elf halves. Positive delivery margin favors Kit Fox. Normalized margin averages `(our deliveries − opponent deliveries) / gifts` equally across maps, as the rules specify.

| Final-source suite | Seeds | Games | W / D / L | Deliveries: Fox / opponent | Margin | Mean normalized margin |
|---|---|---:|---:|---:|---:|---:|
| feature-challenger-v4 | 0–11 | 12 | **9 / 2 / 1** | **1,022 / 909** | **+113** | +6.22 pp |
| v4, exact repetition | 0–11 | 12 | **9 / 2 / 1** | **1,022 / 909** | **+113** | +6.22 pp |
| v4, held-out | 12–35 | 24 | **14 / 2 / 8** | **2,068 / 1,936** | **+132** | +2.99 pp |
| sol61 | 0–11 | 12 | **12 / 0 / 0** | **1,249 / 767** | **+482** | +26.72 pp |
| opus5.5-v1 | 0–11 | 12 | **12 / 0 / 0** | **1,066 / 753** | **+313** | +18.81 pp |

The repeated v4 suite matches **all 48 player action-stream hashes**, including both opponents and both roles. All five final suites match the current runtime source hashes. **77,237 candidate observations received 77,237 matching action ticks.** Both players had zero recorded timeouts, malformed actions, illegal moves, invalid drafts, forced dwell moves, forfeits or stderr output in these suites.

The held-out maps were first used after selecting the strategy. A subsequent correctness fix to exact road-meeting arithmetic was applied and all final suites rerun; scores were unchanged. No strategy parameters were adjusted using held-out results. This is encouraging local evidence, **not proof of tournament dominance**. Held-out v4 losses remain on seeds **13, 16, 17, 23, 26, 28, 31, 33**. The development-suite loss is seed **5**; seeds **1, 9** are draws. `opus5.5-v2` was not evaluated because it was already untracked/in-progress work.

### What benchmarking rejected

| Development variant vs v4, seeds 0–11 | W / D / L | Deliveries | Margin | Decision |
|---|---:|---:|---:|---|
| `01-plan`: driver + greedy Voronoi cutters | 0 / 0 / 12 | 1,022 / 1,220 | −198 | Reject this implementation of the area objective |
| `02-intercept`: bounded forecasts + assignment + beliefs | 9 / 2 / 1 | 1,022 / 909 | +113 | Keep |
| `03-no-goal`: same, goal-belief weight set to zero | 8 / 1 / 3 | 1,022 / 922 | +100 | Keep the nonzero weight for better game points |

The no-goal ablation actually had a slightly better **normalized margin** (+6.48 pp versus +6.22 pp), but fewer game points (8.5 versus 10). Goal inference is a modest, mixed improvement, not a universal win. The cutter comparison changes the pursuit model as a whole; it does not isolate every component. Slow tiles, full PAM/MST loadout optimization and two-ply minimax were **not** independently benchmarked or claimed as implemented.

## Algorithm and plan improvements

### Graph and draft

- CSR-backed **circular Dial shortest paths**, indexed decrease-key heap for risk search, cached APSP and weighted sampled **Brandes** (48 farthest-point landmarks). Float64 distances avoid sentinel overflow; allocation follows actual degree, not the plan's incorrect maximum-degree assumption.
- **Iterative Tarjan bridges are recomputed after each roadblock**. Score high-traffic shortcuts by capped alternate-path delay and weight; finish with a full connectivity check. A capped search is not mistaken for a connectivity proof.
- Balanced cheapest-insertion open routes plus 2-opt partition the gifts. Carry order sacrifices isolated, costly outliers first. This directly approximates delivery travel rather than repeatedly optimizing medoids and MST proxies.
- Elf starts evaluate a **three-delivery opening sequence**, threat, mobility and separation; exclude every gift destination. Goblin starts use farthest coverage followed by two squared-distance medoid passes.
- **No optional slow tiles:** symmetric slowdown before adversarial roadblocks/starts is not presumed beneficial. The plan's protected MST does not guarantee redundant escape routes.
- Recompute full graphs in draft windows. If observations reveal a draft fallback or changed terrain, invalidate and use **lazy SSSP rows**, not an action-time APSP rebuild.

### Elf

One all-goal Dijkstra search per movable loaded Elf minimizes edge travel plus finite, nonnegative snapshot danger costs. Costs use the first and second distinct Goblin threat times, busy timers, immediate opposite-road threats, local exits, recent loops and target persistence. The route selector considers all carried destinations, onward delivery distance and remaining time.

Losses are finite: refusing every possible catch can lose more deliveries than sacrificing a gift. Undeliverable head gifts are cheap armor; a delivery consumed by an unavoidable source-node catch gets an extra penalty. Empty Elves separate from loaded teammates as decoys.

**Important qualification:** this is exact Dijkstra for a fixed heuristic cost function, not exact adversarial time-dependent routing. An earliest-arrival field is possible danger, not a guarantee that a Goblin will wait there or catch every route.

### Goblin

- Sound, permanent **empty-carrier proofs** use consecutive public observations and a collision with a Goblin active both before and after. Busy hunters and missing ticks cannot prove emptiness. Road meetings use integer cross-products, avoiding floating-point misses at exact thirds.
- **Boltzmann goal beliefs** account for route consistency, soften evidence under pursuit, exclude visited nodes and mix in a prior to recover from stolen/delivered/changing targets. Only unambiguous score deltas are attributed as confirmed deliveries.
- A bounded **depth-3 / breadth-4 forecast** combines movement history, visits and the top 12 goal hypotheses.
- Two rectangular **Hungarian assignments** reserve direct chasers, then distribute hunters among interception slots with arrival-time, dwell, probability and crowd costs. This replaced the weaker greedy area-minimization model.
- Immediate unit-edge departure catches and opposite-road catches override assignment. Busy hunters remain inert; explicit legal moves avoid accidental dwell-limit dumping onto long roads.
- Runtime receives a **public-only projection**: no destinations, gift owners, cargo counts or carrying arrays. Getter-trap tests verify this boundary.

## Validation

**17 Node tests pass**, covering independent Floyd-vs-Dial distances; bridge changes; partial-search labels; disconnected fallback; legal and complete drafts; terrain fallback; both JSONL sides; hidden-data access; exact timing; empty proofs; Bayesian normalization; bounded forecast; and small-matrix assignment optimality.

An integration test compares collision geometry with **1,458 actual official-engine one-step outcomes**, plus engine checks for multi-catch/catch-before-delivery. It exposed a floating-point equality miss, now fixed with integer arithmetic. A deliberate busy-timer mutation was killed by the tests. Runtime strict typecheck passes with `erasableSyntaxOnly` and `verbatimModuleSyntax`; the development-only shim supplies just the Node APIs used by the bot.

Local **Node v24.18.0**, macOS, unchanged player-kit 100 ms / 5 s limits:

| Final suite | Max action response | Max init response | Max draft response |
|---|---:|---:|---:|
| v4 | 18.07 ms | 280.05 ms | 260.16 ms |
| v4 repeat | 6.31 ms | 281.46 ms | 260.47 ms |
| Held-out v4 | 32.79 ms | 297.27 ms | 265.38 ms |
| sol61 | 12.40 ms | 285.42 ms | 266.69 ms |
| opus5.5-v1 | 7.05 ms | 281.84 ms | 263.76 ms |

Synthetic stress: **1,500 nodes, 600 gifts, 4 Elves, 32 Goblins, a 50-degree hub**, 100 observation batches per side, including an unexpected terrain resync. Maximum direct strategy time: **7.36 ms Elf / 13.48 ms Goblin**; process RSS peaked at **250.3 MB** while retaining allocations from both stress sides. These are local measurements, not a one-core Linux sandbox guarantee. The Goblin's work is bounded structurally; the Elf and roadblock selector also have emergency wall-clock guards.

## Reproduce

From this experiment directory, with **Node 24+**, Python 3 and TypeScript 5.8+ on PATH:

```sh
npm test
npm run typecheck
node tools/stress.ts

# Use a NEW label for each run; refuses to overwrite evidence.
python3 tools/bench.py my-v4-run feature-challenger-v4 0-11
python3 tools/bench.py my-heldout-run feature-challenger-v4 12-35
python3 tools/bench.py my-sol-run sol61 0-11

python3 tools/verify-results.py
python3 tools/package.py
```

Direct player-kit command from `sleighandseek/`:

```sh
python3 sleigh-and-seek-player-kit/play.py \
  experiments/kit-fox/bot.ts experiments/feature-challenger-v4/bot.ts \
  --seeds 0-11
```

`results/final-*/` contains runnable source snapshots, source/opponent hashes, command/environment metadata, transcripts, summaries, per-process runner audits and compressed full replays (`replays.zip`). Extract a replay JSON and open it in the kit viewer. `results/verification.json`, `tests.txt`, `stress.json` and `package-manifest.json` hold aggregate evidence. The initial three exploratory runs were manually snapshotted before the automated benchmark tool existed; their runtime hashes were recorded retrospectively, while their transcripts and audits were recorded live.

The **runtime-only ZIP is 17,600 bytes**, with 12 members and `bot.ts` at root. Packaging verifies source hashes, import containment, size/count limits, and both sides in fresh extracted subprocesses. Do not upload the whole experiment directory: it includes benchmark evidence.

## Provenance and limitations

This is not a clean-room rewrite. Route insertion, coverage placement, forecast/assignment structure and the audit wrapper reuse `feature-challenger-v4` code inside this experiment. The CSR/Dial design was informed by `opus5.5-v1` and the supplied plan; the graph implementation here is new. Goal inference, exact public empty proof, two-threat finite-risk routing, graph fallback handling, engine oracle and benchmark/package checks are integrated locally. No runtime imports point outside this experiment. Native TypeScript settings were checked against [Node 24's official documentation](https://nodejs.org/docs/latest-v24.x/api/typescript.html).

Remaining limitations: heuristic rather than joint adversarial route costs; static cargo isolation before public roadblocks; imperfect inference after evasive moves; assignment cannot guarantee intercepts; roadmap bridge/traffic scores are local proxies; no optional snow-barrier ablation; no full stateful two-ply simulator. A useful next experiment would be a **small, engine-faithful tactical search near contact**, evaluated as an isolated ablation on new seeds. Broad Voronoi scores and more conservative danger penalties should not be assumed stronger without evidence.
