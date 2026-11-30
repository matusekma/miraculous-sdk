# Kit Fox v2 — measured coordination and bottleneck improvements

**Entry:** `experiments/kit-fox-v2/bot.ts`

**Upload archive:** `experiments/kit-fox-v2/kit-fox-v2-upload.zip` (TypeScript, entry `bot.ts`)

Standalone Node 24 TypeScript, no runtime dependencies or build step. Derived from the original **Kit Fox**, whose runtime hashes remain unchanged. The official engine and all other bots were left untouched. No site upload or champion promotion was performed.

## Bottom line

The four suggested improvements were implemented and evaluated separately. **Keep catch reservations and Elf bottleneck awareness.** Leave broad tactical rollouts, time-based forecasts and Goblin gate guarding disabled: they did not consistently improve the development comparisons.

This is a useful candidate, **not a demonstrated large improvement over Kit Fox**. Two repeated fresh-map comparisons against Kit Fox produced **13 wins, 2 draws, 9 losses and exactly zero total delivery margin**. Their 96 player action-stream hashes match, but host scheduling overruns prevent those runs from satisfying strict timing qualification. A third timing-faulted repeat is retained, not hidden.

## Fresh-map evaluation

Strategy selection used seeds **0–23**. The final source was frozen before evaluating **72–95**, covering all 12 map/Elf-count combinations twice. No parameters were changed based on fresh-map results. Every game swaps roles on the same map.

| Opponent | W / D / L | v2 / opponent deliveries | Margin | Mean normalized margin | Evidence status |
|---|---:|---:|---:|---:|---|
| Original Kit Fox | **13 / 2 / 9** | **1,856 / 1,856** | **0** | +0.077 pp | Same result and all actions in two runs; timing caveat below |
| feature-challenger-v4 | **19 / 0 / 5** | **1,953 / 1,790** | **+163** | +3.982 pp | Clean final retry |
| feature-challenger-v5-goblin | **18 / 0 / 6** | **1,932 / 1,790** | **+142** | +3.308 pp | Clean final run |

Normalized margin gives each map equal weight: average `(our deliveries − their deliveries) / gifts`.

### Timing caveat — do not confuse accepted replies with deadline proof

The host ran substantial unrelated workloads; observed load averages rose from roughly 10 to **48**. Some runs suffered timeouts on **both the candidate and unchanged opponents**. No unrelated processes were stopped or altered.

The original-Kit-Fox comparison `final-fox` had no runner-recorded faults but measured one candidate response at **162.61 ms**. Its identical-action repetition `final-fox-repeat` had an opponent response at **116.88 ms** (candidate maximum **90.87 ms**). A blocked or delayed receiving thread can observe such elapsed times even when the runner accepts the reply. These runs support repeatability, **not strict sub-100-ms timing**.

A third attempt, `final-fox-repeat2`, had **12 candidate and 4 opponent action timeouts**, and finished 11/3/10, −4 deliveries. It is excluded by fault criteria, not by score. The initial v4 fresh-map run also had an opponent timeout; its clean retry retained the same 19/0/5, +163 result.

The new benchmark verifier therefore requires **both**:
1. no recorded timeouts, stale ticks, malformed actions, illegal moves, invalid drafts, forced dwell moves, forfeits or stderr; and
2. no measured response exceeding the action/draft deadlines for either player.

Only `final-v4-retry` and `final-v5` pass that full bar. Their candidate maximum action responses were **29.38 ms** and **26.24 ms**; the opponent maxima were **11.96 ms** and **47.81 ms**. Across those two qualified suites, the candidate answered **44,029 observations with 44,029 matching action ticks**.

**Recommendation:** keep the original Kit Fox available. Before promotion, repeat v2-vs-Kit-Fox under a quiet host or the tournament sandbox. These experiments do not establish that v2 is the strongest available bot.

## Development experiments

Each row below is 24 games, seeds 0–23, except the control. Values are **W/D/L; total delivery margin**. All completed runs have source/opponent hashes, complete replay archives and live runner audits.

| Variant | vs Kit Fox | vs v4 | Decision |
|---|---:|---:|---|
| `00-control`, unchanged copy, seeds 0–11 | 0/12/0; 0 | — | Baseline identity confirmed |
| `01-reservations` | **14/4/6; +21** | **18/1/5; +189** | Keep |
| `02-contact-search` | 5/0/19; −218 | 9/1/14; −68 | Reject; both suites also timing-faulted |
| `03-endgame-search`, at most 3 gifts | 14/4/6; +21 | 18/0/6; +177 | No consistent gain; disable |
| `04-time-forecast` | 9/1/14; −52 | 14/1/9; +112 | Reject |
| `05-bottlenecks`, both sides | 14/2/8; −11 | 18/1/5; +237 | Mixed; split the sides |
| `06-selected`, reservations + Elf pockets | **14/4/6; +21** | 18/1/5; +215* | Freeze conservative combination |

`*` The selected-v4 development retry had timing faults, so +215 is **not qualified**. The first selected-v4 attempt was interrupted by the parent command timeout after 23 maps and has no complete audit; it is marked `INTERRUPTED.md`. Earlier clean side-isolated evidence supported retaining Elf pocket penalties: against v4, Elf deliveries increased **2,127 → 2,147**, while against Kit Fox the total remained **2,012**. Goblin gate guarding conceded **32 more** gifts to Kit Fox but **28 fewer** to v4; that opponent dependence is why it is off by default.

The full tactical variant's unfavorable scores are contaminated by timing faults and should not be interpreted as an exact strength estimate. The clean restricted-search trial also failed to improve the combined comparison, so there was no basis to enable it. The forecast trial changed horizon, arrival alternatives and departure-occupancy scoring together; it does not prove all time-based prediction is a bad idea.

## What changed

### Enabled: reserve immediate Goblin catches before assignment

`src/goblin.ts` now identifies immediate catch moves before constructing the global allocation. A locked hunter cannot simultaneously fill a hypothetical interception/chaser slot. Its old target memory is cleared, and the remaining hunters are assigned around that current-action commitment.

This does **not** assume a catch necessarily yields a gift: enemy cargo is private. It reserves the known move, not an invented future destruction timer. Busy hunters remain inactive and legal dwell handling is preserved.

### Enabled: Elf one-exit-region awareness

`src/topology.ts` uses iterative low-link DFS on the **actual Elf graph after roadblocks** to identify small one-exit components, including cycles attached through an articulation node. It selects outermost regions of at most 80 nodes and at most half the map.

The Elf adds a finite entry penalty when:
- it is entering through that region's only gate;
- it still carries gifts outside the region; and
- a Goblin could threaten the gate before a simple delivery-and-return estimate.

It does not penalize exits, forbid entering, or tax a region containing all remaining cargo. This is a heuristic trap penalty, not a proof of capture or an exhaustive enumeration of all articulation sides.

### Implemented, tested, but disabled: tactical combat rollouts

- `src/combat.ts`: exact one-tick transitions for the represented units and supplied actions/order. Includes transit, legal roads, forced dwell, all-node-catches-before-edge-catches, catch pinning, swaps, multi-catches, carry order, delivery ordering and busy timers.
- `src/tactical-search.ts`: at most six initial actions (including stay), four nearby Goblins, three response policies and 16 ticks: at most **288 simulated steps per call**. Uses delivery rewards, cargo-loss values and progress, with baseline preference.
- The transition kernel is checked against **1,200 randomized official-engine states**, including multiple Elves, hunters, roadblocks, timers and Goblin orders.

The search is **not exhaustive minimax**. Local opponent policies, Elf continuations, hidden seeded order and the terminal evaluation are approximations; distant units and teammates are omitted in its single-Elf rollouts. The poor broad-search result illustrates that an accurate transition kernel alone does not make a strong planner.

### Implemented, tested, but disabled: temporal forecasts and gate ambushes

Temporal forecasts extend cheap-road predictions beyond three edges, enforce a 12-tick horizon after the committed transit endpoint, allow two distinct arrival times per node and cap tasks at 49 per Elf. They account for the Elf departure-occupancy catch window in assignment lateness costs. They lost to the retained depth-three forecasting policy in this trial.

Goblin gate tasks promote interception at the exit of a trapped region while retaining a direct chaser. They were inconsistent across opponents and are disabled separately from Elf pocket awareness.

The options remain in `src/params.ts` for reproducible follow-up experiments:

```ts
reserveCatches: true,
tacticalSearch: false,
tacticalCargoLimit: 3,
timeForecast: false,
elfBottlenecks: true,
goblinBottlenecks: false,
```

Do not enable the rejected options and assume the packaged candidate's benchmark results still apply. Longer gift-sequence planning and learned opponent adaptation were deferred, not silently claimed as implemented.

## Verification and artifact

- **30 Node tests pass**, including all 17 inherited tests.
- **2 Python benchmark tests pass**, including rejection of a measured overrun even when the runner accepted every reply.
- **2,658 engine comparisons:** 1,458 inherited collision-geometry cases plus 1,200 full combat-transition fixtures.
- Strict runtime typecheck passes with `erasableSyntaxOnly` and `verbatimModuleSyntax`.
- A deliberately inverted destruction-countdown condition was killed by the combat tests.
- Original Kit Fox runtime hashes still match the control's opponent manifest.
- Two original-Kit-Fox repeats match **96 action-stream hashes** across both roles and both players; timing status is deliberately separate.
- Synthetic stress: 1,500 nodes, 600 gifts, 4 Elves, 32 Goblins, a 50-degree hub, 100 batches per side, including terrain resync. Maximum direct action time **12.85 ms Elf / 23.18 ms Goblin**, peak observed RSS **213.0 MB**. Local macOS Node **v24.18.0**, not a Linux one-core sandbox guarantee.
- Runtime-only ZIP: **23,169 bytes**, 15 members, `bot.ts` at root. Packaging verifies current source hashes, import containment and site limits, then smoke-tests both sides from a fresh extraction. It contains no tests, evaluation code, replays or opponents.

## Commands

From `experiments/kit-fox-v2/`, with Node 24+, Python 3 and TypeScript 5.8+ on PATH:

```sh
npm test
npm run typecheck
PYTHONDONTWRITEBYTECODE=1 python3 test/test_bench.py
node tools/stress.ts

# NEW labels only: existing evidence is never overwritten.
python3 tools/bench.py my-fox-run kit-fox 72-95
python3 tools/bench.py my-v4-run feature-challenger-v4 72-95
python3 tools/bench.py my-v5-run feature-challenger-v5-goblin 72-95
python3 tools/verify-results.py
python3 tools/package.py
```

Those fresh-map seeds have now been inspected. If tuning continues, use new untouched seeds for the next final assessment.

`results/verification.json` separates strictly qualified suites, repeatability-only evidence, other completed runs and the interrupted run. Every trial's `source/` is runnable. `replays.zip` holds full official replay logs; extract a JSON to view it in the player-kit viewer. `command.json` and manifests bind runs to exact sources and environments. `package-manifest.json` binds the ZIP to the final source. **Upload only `kit-fox-v2-upload.zip`, not the evidence directory.**
