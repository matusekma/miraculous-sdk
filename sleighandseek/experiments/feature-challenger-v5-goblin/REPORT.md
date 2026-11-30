# V5 Goblin safe-optimization handoff

Output: /Users/I525746/development/work/miraculous-sdk/sleighandseek/experiments/feature-challenger-v5-goblin/

## Decision

Accepted a conservative Goblin-only improvement. The gate is stricter than aggregate parity: no individual seed regresses. Astra concessions fall from 953 to 939 on seeds 0–11; its seed 4 improves from 77 to 63. Elf execution files and features are byte-identical to V4, with identical results, action streams, and replay states in all 108 required Elf halves.

## Inspection and scope

Inspected rules, protocol, sandbox limits, player-kit README and TypeScript starter, V4/V5 source, feature compiler, tests, experiment tools, inherited audits, source manifests, and replay evidence. No matching candidate evaluation or writer process was running when ownership began. All writes stayed in this output directory. V4 and opponent runtime manifests remain unchanged. No shared evaluator, other candidate, Git state, commit, push, or upload was changed.

The inherited 01-empty labels were not accepted on their names. Missing V4 Astra/V2/V3/held-out baselines were generated, and the complete inherited audits were compared seed by seed. Unrestricted empty-Elf exclusion regressed Sol56 seed 11, Astra seeds 7/8, V2 seed 11, and held-out V3 seeds 19/22. These experiments remain preserved as rejected final-strategy evidence. A failed baseline path setup is retained in results/rejected-setup-baseline; it was never used as completed evidence.

## Strategy and changes

Elf: unchanged balanced insertion, sacrifice ordering, clear slow tiles, safe burst starts, and threat-aware all-goal delivery routing. bot.ts, src/elf.ts, src/strategy.ts, src/draft.ts, src/graph.ts, src/assignment.ts, src/types.ts, and features/elf.feature match frozen V4 SHA-256 hashes. The compiled Elf config matches exactly.

Goblin: inherited weighted graph ETAs, map-wide opening coverage, connected detour blocks, public trajectory forecasts, and global assignment. Consecutive public observations can prove an Elf empty when an active Goblin overlaps its occupied nodes but starts no destruction. Proven-empty Elves are excluded from prediction and immediate pursuit. The feature-compiled max_empty_elves = 2 limits this to one- and two-Elf games; three- and four-Elf games retain V4 behavior. Runtime reads no feature text, seed, opponent identifier, gift destination, private loadout, owner, carrying count, or gift field.

External SDK5 concession and event-timing logs were treated only as hypotheses: smart 59.5%, spatial 49.9%, four-Elf 52.9%, first delivery tick 2.5 versus first destruction 26.6. Existing opening coverage and weighted ETAs were retained rather than promoting an unproved opening change. The demonstrated gain comes from assigning hunters away from proven decoys, with the larger-team change rejected to preserve every seed.

Changed runtime/feature files: src/goblin.ts, src/policy.ts, features/goblin.feature, src/generated/feature-config.ts. Updated package name and README; added Elf-byte-parity tests, capped-inference/assignment/weighted-ETA tests, and strict gate tests. Minimally repaired baseline.py to accept held-out seeds and experiment.py to normalize external opponent paths. Replaced the stale V4-specific acceptance verifier with the required V5 gate.

## Required results

| Opponent | Seeds | Elf delivered, V4 = V5 | V4 conceded | V5 conceded | Gain |
| --- | --- | ---: | ---: | ---: | ---: |
| Frozen baseline | 0–11 | 1746 | 31 | 31 | 0 |
| TypeScript feature bot | 0–11 | 1746 | 31 | 31 | 0 |
| Sol56 | 0–11 | 1300 | 815 | 807 | 8 |
| Sol61 | 0–11 | 1202 | 856 | 855 | 1 |
| Astra | 0–11 | 1099 | 953 | 939 | 14 |
| Feature V1 | 0–11 | 1099 | 951 | 951 | 0 |
| Feature V2 | 0–11 | 1065 | 964 | 964 | 0 |
| Feature V3 | 0–11 | 971 | 880 | 880 | 0 |
| V3 held-out | 12–23 | 1113 | 1034 | 1023 | 11 |

All 108 individual Goblin halves concede no more than V4. All 108 Elf results, action hashes, and normalized full replay states match V4. Astra is an improved core opponent. V1/V2/V3 are unchanged on the fixed corpus; held-out V3 improves by 11 with no individual-seed regression. The old experiment target_scores heuristic is not this task's acceptance gate; V2 and held-out runs can fail that old heuristic while passing the required strict V5 gate.

## Commands run

From the output directory, with Python bytecode writes disabled:

    PYTHONDONTWRITEBYTECODE=1 python3 tools/baseline.py astra astra
    PYTHONDONTWRITEBYTECODE=1 python3 tools/baseline.py v2 feature-challenger-v2
    PYTHONDONTWRITEBYTECODE=1 python3 tools/baseline.py v3 feature-challenger-v3
    PYTHONDONTWRITEBYTECODE=1 python3 tools/baseline.py heldout feature-challenger-v3 12-23
    node tools/generate.ts
    npm run typecheck -- --typeRoots /Users/I525746/development/work/miraculous-sdk/elfos/node_modules/@types
    node --test test/goblin-v5.test.ts test/protocol.test.ts
    npm test
    PYTHONDONTWRITEBYTECODE=1 python3 tools/test-gate.py
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-baseline ../baselines/ts-starter-v1
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-typescript ../typescript
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-sol56 sol56
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-sol61 sol61
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-astra astra
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-v1 feature-challenger
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-v2 feature-challenger-v2
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-v3 feature-challenger-v3
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 02-safe-heldout feature-challenger-v3 12-23
    PYTHONDONTWRITEBYTECODE=1 python3 tools/verify-results.py 02-safe
    PYTHONDONTWRITEBYTECODE=1 python3 tools/package.py
    PYTHONDONTWRITEBYTECODE=1 python3 tools/test-package.py
    PYTHONDONTWRITEBYTECODE=1 python3 ../../sleigh-and-seek-player-kit/play.py bot.ts random --seeds 0-1 --log results/player-kit-smoke
    PYTHONDONTWRITEBYTECODE=1 python3 tools/experiment.py 03-repeat-astra astra
    PYTHONDONTWRITEBYTECODE=1 python3 tools/compare-replays.py results/02-safe-astra/replays results/03-repeat-astra/replays
    node --test test/timing.test.ts
    (cd results/upload-smoke && npm test)

Compiler and typecheck pass. The candidate has no local Node typing installation; typecheck explicitly reused existing development typings without copying or changing them. Plain npm run typecheck initially failed for missing Node typings, then the explicit typeRoots command passed. A test attempted to mutate a readonly compiled parameter; that test was corrected before any accepted corpus snapshot.

68 TypeScript tests pass in the candidate and independently in the extracted package. Six gate tests and five package tests pass. The focused JSONL smoke passes both sides. The direct player kit smoke wins both maps against random with no reported protocol fault. Astra repeats identically: 48 action streams and 24 replay halves match.

Across the required candidate corpus, 129281 observations all have matching echoed action ticks; zero timeouts, illegal moves, forced dwell moves, malformed replies, forfeits, or stderr processes. Maximum action response is 48.966166 ms, below 100 ms; maximum draft is 1046.037709 ms, below 5000 ms; maximum ready is 766.356000 ms. No action reaches 90 ms.

The dedicated 1500-node/4-Elf/32-Goblin benchmark passes: maximum Elf action 11.133833 ms, Goblin action 2.523334 ms, setup under 5000 ms, RSS 172844344 bytes under 512 MiB. These are local measurements, not a claim of sandbox deployment.

## Reusable artifacts

- results/acceptance.json: full per-seed strict acceptance, source-integrity and protocol evidence.
- results/02-safe-*/: immutable source snapshots, commands, opponent hashes, audits, replays, summaries and transcripts.
- results/v4-*/: matched V4 baseline evidence and runtime/opponent manifests.
- results/repeat-validation.json and results/astra-determinism.json: repeat proof.
- results/resumed-*.txt: typecheck, test, timing, protocol, package and player-kit validation transcripts.
- candidate-upload.zip: self-contained package, 24 files, 33056 bytes; SHA-256 6546d5305dba09ba4af5f53e063849b185af9a4c1fa8d821015498dc3c172bbc.
- results/package-manifest.json: package byte hashes and both-side extracted smoke proof.

## Weaknesses and remaining work

No requested work remains blocked. Three- and four-Elf games intentionally receive no new strategy improvement. Failed mid-road catches are not inferred; opening coverage and weighted ETAs are V4 implementations, not newly improved algorithms. Fixed and held-out success cannot guarantee unseen-map or unseen-opponent performance, and destinations remain private. No upload or sandbox acceptance is claimed.
