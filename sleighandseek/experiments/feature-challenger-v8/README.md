# Feature challenger V8

A generic, deterministic, dual-side JSONL bot for Node 24. Entry: bot.ts. No runtime dependencies, feature parsing, clock, random numbers, seed, opponent identity, or private Goblin gift information.

## Compile and run

    node tools/generate.ts
    node bot.ts
    npm test
    npm run typecheck -- --typeRoots /Users/I525746/development/work/miraculous-sdk/elfos/node_modules/@types
    PYTHONDONTWRITEBYTECODE=1 python3 ../../sleigh-and-seek-player-kit/play.py bot.ts random --seeds 0-1

Edit only the two static files in features/; regenerate before testing. The strict compiler accepts exactly one rule per required phase plus ordered `mode_selector` rules. Each selector rule names a validated public-or-own-state metric condition, priority, mode, implemented algorithm, and explicit fallback state. It rejects unknown steps, comments, tags, duplicate phases, duplicate priorities or metrics, omitted parameters, invalid ranges, nonfinal or multiple fallbacks, code, and unsupported modes or algorithms. Runtime imports only generated TypeScript config. Tests cover generated-config freshness, transitions, priority, fallback, algorithm dispatch, and Goblin privacy.

## Implemented policies

Elf:

* **balanced-insertion**: weighted graph route insertion and local route improvement, balanced work, difficult cargo first; balance and sacrifice control those choices.
* **concealed-clear**: no added slow tiles, avoiding private-route disclosure.
* **safe-burst**: choose legal starts using three-delivery lookahead, weighted safety, crowding and escape degree. **safe-region** instead maximizes reachable graph territory plus own-goal weight territory, using the burst cost only as a tie-break. **adaptive-start** selects the territory objective for team sizes in the feature-configured range when its opening cost remains bounded, or when it gains enough reachable weighted territory over the burst start; otherwise it selects the burst objective.
* **catch-budget**: one bounded all-goal timed route tree, distinct-Goblin threat masks, finite catch cost, committed opposite-road risk, speculative threat horizon, escape territory, and target persistence. **timed-budget** prices threats; **finite-loss-breakthrough** additionally excludes targets provably sacrificed on the first road, using only the Elf's own cargo order and public committed movement.
* **all-goal**: nonnegative snapshot-risk Dijkstra; **adaptive-landmark**: bounded landmark A*. Both remain executable alternatives.
* Ordered feature-defined state rules select decoy, cruise, evade, recover or sprint on each Elf decision. The selected rule dispatches its named routing algorithm; empty Elves use only the selected decoy-separation algorithm.

Goblin:

* **detour-cover**: traffic-weighted forced-detour roadblocks, verifying connectivity after each closure; farthest-first starts with graph-distance Voronoi refinement.
* **public-assignment**: bounded weighted trajectory forecast, one chaser per Elf, then minimum-cost rectangular assignment for interceptors. **public-empty-assignment** also excludes proven empty Elves.
* Ordered feature-defined public-state rules select contain, intercept, sweep or finish on each Goblin decision and dispatch public-assignment, public-empty-assignment, or territory-assignment. **territory-assignment** and **weighted-cut** use coordinated sequential best responses to minimize weighted Elf escape regions. Heading weight scales from the feature-configured solo value to the configured full-team weight across its configured team span; proximity discounts distant territory; passes bounds refinement; catch rewards guaranteed catches; approach breaks ties toward assigned interception tasks. A two-minimum arrival envelope accelerates exclusions without changing decisions.
* **node-evidence**: infer empty cargo only after a failed active catch at public occupied nodes. **node-and-crossing-evidence** additionally proves failed opposite-road crossings between consecutive public observations. No guessed cargo or private destination is accessed. max_empty_elves controls the applicable team-size cap.

Algorithms use current game graph, legal moves, config, positions, transit, roadblocks, snow, tick, and observed movement only. The Goblin receives a projected public observation that removes gifts and all Elf-private fields. Strategic policy changes require feature edits and generated config; there are no command-line or environment overrides.

## Evidence and packaging

`V6_SOURCE_MANIFEST.json` records the copied V6 source hashes and exclusions; V6 itself remains untouched. Local tools instrument the unmodified player-kit engine without changing its game rules. Match directories retain source snapshots, opponent hashes, audits, exact scores, commands, transcripts and full replays. The acceptance gate requires 12 wins on seeds 0–11 against Astra, feature-challenger through V7, Kit Fox V2, Opus 5.5 v2, Sol56 and Sol61, plus identical full repeats; aggregate margin is insufficient and a draw fails. Held-out seeds 12–23 require wins against V4, V5, V6, V7, Kit Fox V2 and Opus. The distinct randomized unseen suite uses that same strong-opponent set after strategy freeze. Result folders and `match-manifest.json` use the exact opponent label `kit-fox-v2`; V1 `kit-fox` is optional and is not substituted for V2.

    PYTHONDONTWRITEBYTECODE=1 python3 tools/package.py
    PYTHONDONTWRITEBYTECODE=1 python3 tools/test-package.py

The local candidate-upload.zip includes bot.ts at its root and all runtime imports below it. No site upload is authorized. See REPORT.md and results/acceptance.json for final results and exact failed seeds.

## Limits

Timed routing keeps one label per node, not every distinct threat mask, so it is a bounded risk heuristic rather than an optimal adversarial solver. Each Goblin counts once along a speculative path; repeated catches after destruction are modeled by replanning, not a complete time-expanded game. Private destinations cannot be known by Goblins. Weighted territory and forecast headings may be fooled by feints. Local tests do not prove sandbox timing or unseen-opponent dominance.
