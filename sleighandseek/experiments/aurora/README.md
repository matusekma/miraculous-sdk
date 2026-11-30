# Aurora — adaptive roadblocks and multi-delivery planning

**Upload:** [`aurora-upload.zip`](aurora-upload.zip) — TypeScript, entry **`bot.ts`**.

Standalone Node **24+**, no runtime dependencies or build step. Based on the game rules in `../../docs/`. Existing experiments and the official engine were not modified. No site upload or champion promotion was performed.

## Result

The frozen candidate beat **every one of the 13 existing runnable experiments in its head-to-head aggregate** on held-out seeds **120–143**. It did **not** win every individual game.

Each comparison is 24 role-swapped games: all 12 map-kind/Elf-count combinations twice. These seeds were specified before development and never used for tuning. Development used seeds 0–23; no runtime changes were made after the final source freeze.

| Opponent | Wins / Draws / Losses | Delivery margin | Mean normalized margin |
|---|---:|---:|---:|
| feature-challenger-v6 | **15 / 1 / 8** | +182 | +4.89 pp |
| kit-fox-v2 | **18 / 1 / 5** | +223 | +7.26 pp |
| kit-fox | **21 / 0 / 3** | +214 | +7.80 pp |
| opus5.5-v2 | **24 / 0 / 0** | +472 | +14.45 pp |
| feature-challenger-v5-goblin | **24 / 0 / 0** | +368 | +12.80 pp |
| feature-challenger-v4 | **24 / 0 / 0** | +369 | +12.90 pp |
| feature-challenger-v3 | **24 / 0 / 0** | +476 | +15.24 pp |
| feature-challenger-v2 | **23 / 0 / 1** | +694 | +20.47 pp |
| feature-challenger | **24 / 0 / 0** | +771 | +23.80 pp |
| astra | **24 / 0 / 0** | +902 | +26.97 pp |
| opus5.5-v1 | **24 / 0 / 0** | +1,025 | +29.65 pp |
| sol56 | **24 / 0 / 0** | +1,500 | +45.04 pp |
| sol61 | **24 / 0 / 0** | +1,173 | +36.07 pp |
| **Total** | **293 / 2 / 17** | **+8,369** | **+19.79 pp** |

**294 / 312 game points (94.23%)**. Normalized margin averages `(our deliveries − theirs) / gifts`, giving each map equal weight. The aggregate includes related bot lineages, not 13 wholly independent adversarial strategies.

All 13 final suites passed the strict audit on their first run: no timeouts, stale ticks, malformed replies, illegal moves/drafts, forced dwell moves, stderr, forfeits, or measured deadline overruns for either player. Candidate: **281,141 observations and matching action ticks**, worst measured action **87.70 ms**, worst draft **1,213.30 ms**.

Full repeats versus v6 and Kit Fox v2 had the same scores and passed the audit. Across both repeats, **192 player action-stream hashes and 96 complete replay halves match**. Replay comparison excludes only timestamps and run-specific player paths.

Evidence: [`results/report.json`](results/report.json), [`results/frozen-source.json`](results/frozen-source.json), and each `results/final-*/` directory. Non-winning seeds are retained in the report. Commands, environment, source snapshots/hashes, opponent hashes, all per-seed scores, protocol audits, transcripts, and local replay ZIPs are retained. Large replay ZIPs are locally ignored by Git, not included in the upload.

## Algorithm

### New: adaptive roadblock search

`src/roadblocks.ts` recomputes approximate road traffic **after every accepted closure**, using 24 deterministic shortest-path-tree samples over the actual open Elf graph. Each iteration refreshes the candidate pool rather than keeping the initial shortlist.

The 70 most promising roads are ranked by traffic relative to traversal time. Each proposed closure is evaluated by the additional endpoint detour it creates, weighted by its updated traffic. A closure is accepted only if an alternate path exists, preserving connectivity. Detour values are capped at 60 ticks to prevent one remote bottleneck from dominating.

Why it helps: closing one shortcut changes where future traffic goes. Stale traffic estimates repeatedly optimize against routes the opponent can no longer use. The new search follows those diverted routes while exploiting the fact that roadblocks restrict Elves, not Goblins. It uses topology and public terrain only—not gift destinations or opponent identity.

### New: three-delivery receding-horizon scoring

`src/planning.ts` adds a bounded continuation value to the Elf’s existing timed, catch-priced route cost. For a proposed first delivery, it examines up to six nearest second deliveries, then the nearest distinct third delivery:

```text
first-route cost + min(0.45 × distance(first, second)
                    + 0.20 × distance(second, third))
```

Missing continuations cost zero; no gift can be selected twice. This discourages repeatedly choosing a slightly nearer isolated destination over a productive cluster. It replans after each decision rather than locking into a tour, and switches off continuation costs in sprint mode. The lookahead uses graph distances, not an exact simulation of future opponents.

### Retained strong mechanics

The final runtime derives from **feature-challenger-v6**: balanced route insertion, difficult cargo first as sacrificial protection, no revealing slow tiles, adaptive safe starts, distinct-Goblin timed threat masks, finite catch economics, committed-crossing checks, proof-based empty-Elf inference, coordinated weighted territory reduction, and assigned interception targets.

Early prototypes used **Opus 5.5 v2** graph/risk/territory mechanics. Their snapshots remain in `results/`, but that runtime is not in the upload. Benchmark auditing and packaging were adapted from **Kit Fox v2** tools. The final runtime has no imports from other experiments. Attribution is architectural/code reuse, not a claim that all underlying mechanics are new.

There are no seed-specific branches, opponent-name tests, learned identities, clocks, random decisions, filesystem reads, environment/CLI strategy overrides, or private Goblin gift information in the runtime. The inherited feature files define baseline parameters; the two new algorithms are ordinary TypeScript, not generated feature rules.

## Development decisions and ablations

All results below use development seeds 0–23 unless stated otherwise. Values are W/D/L and total delivery margin.

| Variant | vs v6 | vs Opus v2 | vs Kit Fox v2 |
|---|---|---|---|
| Exact v6 control, seeds 0–11 | 0/12/0; 0 | — | — |
| Delivery lookahead only | 7/4/13; +39 | 21/0/3; +335 | 21/0/3; +231 |
| **Lookahead + adaptive roadblocks** | **16/2/6; +126** | **22/0/2; +401** | **20/1/3; +317** |
| Adaptive roadblocks only | 16/1/7; +87 | timing-faulted | timing-faulted |

The selected combination has clean evidence against all three strong comparisons. Roadblocks-only had slightly lower points/margin versus v6; its other runs encountered host timing faults and are **not qualified strength evidence**, even though one had favorable scores. They are retained rather than silently discarded.

Rejected: smooth territorial scoring on the Opus prototype (consistently worse), altered risk constants without better results, and a visited-node territorial discount on the v6 foundation (10/4/10, −5 versus v6). These alternatives are absent from the final runtime; snapshots document them. The roadblock improvement changes sampling, repeated traffic estimation, and candidate refresh together; no claim is made that the effect of each subcomponent was independently isolated.

## Verification and reproduction

With Node 24, Python 3, and TypeScript 5.8+ on PATH, from this directory:

```sh
npm test
npm run typecheck
node tools/stress.ts

# New labels only; old evidence is never overwritten.
python3 tools/bench.py my-v6-run feature-challenger-v6 120-143
python3 tools/bench.py my-fox-run kit-fox-v2 120-143

# Verify frozen source, every final opponent, timing, and complete repeats.
python3 tools/report.py
python3 tools/package.py
node bot.ts
```

- **32 tests pass:** 25 inherited algorithm/boundary tests plus 7 new planning, adaptive-roadblock, randomized-invariant, and standalone JSONL tests.
- Strict runtime typecheck passes (`erasableSyntaxOnly`, no runtime transpiler).
- Forty varied weighted graphs test closure connectivity, budget, uniqueness, determinism, and unchanged hunter distances.
- Inverting the closure connectivity guard makes the tests fail; restored source passes.
- Synthetic stress: 1,500 nodes, 600 gifts, 4 Elves, 32 Goblins, degree-50 hub, 100 action fixtures per side. Maximum direct action time **31.42 ms Elf / 11.45 ms Goblin**; peak observed RSS **208.2 MiB**. These are synthetic positions, not a real-game trajectory or a draft-fallback recovery test.
- Runtime-only ZIP: **21,798 bytes**, `bot.ts` at root. Extracted-archive smoke tests exercise the complete draft and action protocol for both sides. Package manifest binds every member and the archive hash to the frozen source.

## Limits

This is evidence of an improvement across the available field and these fresh maps, **not proof of winning against unknown tournament bots**. The 24 held-out maps have now been inspected; use a new set if tuning continues. Fixed seeds across opponents are correlated observations, and several opponents share ancestry.

Timed routing retains one label per node rather than solving the full adversarial state space. Speculative pursuit and future collection remain approximations; the heading model can be fooled by feints. Roadblock traffic is sampled shortest-path-tree load, not exact all-pairs betweenness or a minimax policy. Performance was measured on local macOS Node 24.18.0, not the Linux one-core tournament sandbox. Validate the archive there before final submission.
