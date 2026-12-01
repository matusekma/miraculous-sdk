# Feature Challenger V7 handoff

Output: /Users/I525746/development/work/miraculous-sdk/sleighandseek/experiments/feature-challenger-v7/

## Decision

Accepted the generated catch-budget runtime after the danger-all-goal trials regressed against available Opus V2. The generic public-danger all-goal A* implementation, compiler policy, and correctness tests remain as a rejected executable alternative; final generated config does not select it. Final V7 improves the current V6 checkout against Opus V2 from 9/1/2 and +94 margin to 11/1/0 and +137.

No Opus V4 or Opus V5 candidate exists in the supplied worktree, so those requested comparisons could not run. Feature Challenger V4 and V5 were available and were run. No substitute was mislabeled as Opus.

## Strategy

Elf draft uses balanced weighted insertion and difficult-cargo sacrifice ordering. Adaptive empty cargo is bounded by floor(n_elves * 0.25), capped below n_elves, and requires at least 4 Elves, at least 8 gifts per delivery Elf, average graph degree 3.2–4.5, and the compiled destination-spread threshold. It never removes all delivery capacity and uses no seed, opponent, map kind, source path, or node-count identity. Empty Elves choose lure, screen, or survive from loaded-Elf count, public Goblin pressure, graph centrality, separation, and remaining-time fraction.

The selected Elf mover retains bounded finite-loss catch-budget routing because it passed the corpus. The implemented danger-all-goal alternative uses exact roadblocked base distances as an admissible A* heuristic and only nonnegative danger costs. Its public field uses Goblin node/transit, weighted remaining ETA, busy/destroy timer, opposite-road commitment, roadblock detour, and public heading projection. Unsettled bounded goals remain unreachable rather than being reported optimal.

Goblin setup uses weighted coverage and connectivity-preserving detour roadblocks. Movement uses public trajectory, transit, timer, heading, failed-catch evidence, escape territory, and coordinated assignment. Goblin projection strips destinations, carrying, gifts, owners, and carry counts; privacy getter tests pass.

## Fixed seeds 0–11

| Opponent | W / D / L | V7 | Opponent | Margin |
| --- | ---: | ---: | ---: | ---: |
| Astra | 11 / 0 / 1 | 1164 | 858 | +306 |
| Feature Challenger V1 | 11 / 1 / 0 | 1154 | 819 | +335 |
| Feature Challenger V2 | 11 / 0 / 1 | 1160 | 854 | +306 |
| Feature Challenger V3 | 11 / 0 / 1 | 1056 | 793 | +263 |
| Feature Challenger V4 | 12 / 0 / 0 | 1056 | 855 | +201 |
| Feature Challenger V5 Goblin | 12 / 0 / 0 | 1044 | 855 | +189 |
| Opus 5.5 V2 | 11 / 1 / 0 | 1108 | 971 | +137 |
| Sol56 | 12 / 0 / 0 | 1601 | 792 | +809 |
| Sol61 | 12 / 0 / 0 | 1403 | 820 | +583 |

Fixed total: 103 wins, 2 draws, 3 losses across 108 games; 10,746 versus 7,617 deliveries.

## Held-out seeds 12–23

| Opponent | W / D / L | V7 | Opponent | Margin |
| --- | ---: | ---: | ---: | ---: |
| Feature Challenger V4 | 11 / 0 / 1 | 1200 | 1029 | +171 |
| Feature Challenger V5 Goblin | 11 / 0 / 1 | 1198 | 1029 | +169 |
| Opus 5.5 V2 | 9 / 0 / 3 | 1218 | 1107 | +111 |

Held-out total: 31 wins, 0 draws, 5 losses; 3,616 versus 3,165 deliveries.

## Frozen random seeds

Seeds: 887319240, 662224117, 70537826, 776384835, 161472040, 608708405, 911028510, 914823943, 120568472, 290997369, 305108122, 788766179. Drawn from OS entropy after runtime freeze, one per residue class; retained in results/random-seeds.json.

| Opponent | W / D / L | V7 | Opponent | Margin |
| --- | ---: | ---: | ---: | ---: |
| Feature Challenger V4 | 10 / 1 / 1 | 936 | 769 | +167 |
| Feature Challenger V5 Goblin | 10 / 1 / 1 | 936 | 769 | +167 |
| Opus 5.5 V2 | 10 / 0 / 2 | 958 | 858 | +100 |

Random total: 30 wins, 2 draws, 4 losses; 2,830 versus 2,396 deliveries.

## Rejected trials versus Opus V2, seeds 0–11

| Trial | W / D / L | Margin | Decision |
| --- | ---: | ---: | --- |
| Additive public-danger all-goal A* | 8 / 0 / 4 | +59 | Rejected: four losses |
| Timed all-goal A* with direct projection | 11 / 0 / 1 | +140 | Rejected: accepted draw became a loss |
| Timed all-goal A* with projected path cost | 11 / 0 / 1 | +140 | Rejected: same loss |
| Projected legacy catch-budget trial | 11 / 1 / 0 | +151 | Not promoted: single-opponent trial lacked full-matrix and held-out gates |

The final runtime was frozen before fixed, held-out, and random matrices. Exact per-seed rows, manifests, protocol audits, and rejected snapshots are in results/acceptance.json and named result folders.

## Commands and validation

    node tools/generate.ts
    npm test
    npm run typecheck -- --typeRoots /Users/I525746/development/work/miraculous-sdk/elfos/node_modules/@types
    node --test test/protocol.test.ts test/v7.test.ts
    PYTHONDONTWRITEBYTECODE=1 python3 ../../sleigh-and-seek-player-kit/play.py bot.ts random --seeds 0-1 --log results/player-kit-smoke
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py <label> <opponent> <seeds>
    PYTHONDONTWRITEBYTECODE=1 python3 tools/package.py
    PYTHONDONTWRITEBYTECODE=1 python3 tools/test-package.py

89/89 full tests, 18/18 focused tests, typecheck, 5/5 package tests, and extracted dual-side smoke pass. Player kit smoke wins both games: 46/46 and 92/92 as Elf; random delivers 0/46 and 1/92 against V7 Goblin.

Across 15 accepted benchmark runs: 360 processes, 196,307 observations, 196,307 echoed ticks, zero forfeits, faults, or stderr processes. Max response: 53.844 ms action, 819.947 ms Goblin setup, 559.930 ms Elf starts, 681.321 ms ready; all below 100 ms and 5,000 ms limits. The 1500-node/4-Elf/32-Goblin synthetic test also passed; local timing is not a sandbox guarantee.

## Package

candidate-upload.zip is self-contained with bot.ts at root and runtime imports below it. Size: 45,124 bytes. SHA-256: 29bf8aad9beb1ebcd63d7e24423d7b8d9bcde0a0390fe17376f03053b4274b6e. It was created and tested but not uploaded.

## Known weaknesses

Rejected A* variants still lose fixed seed 0 against Opus V2. The accepted policy loses 3/12 held-out and 2/12 frozen-random Opus V2 games. Final generated policy is catch-budget, not implemented all-goal A*, because A* regressed the gate. Empty-cargo count is fixed at loadout before public pressure and time exist; only later role responds to those signals. Projection can be fooled by feints. Bounded routing keeps one label per node, not every time/threat state. Opus V4/V5 remain untested because no artifacts were supplied. No site upload, commit, or push occurred.
