# Feature challenger v2

Independent dual-side bot at `bot.ts`. Run with Node 24 or newer. All runtime imports are below this directory; the only runtime Node API is node:readline. No feature parsing, filesystem reads, network, randomness, or clock-based decisions occur at runtime.

## Verified result

Fixed player-kit seeds **0–11**, both sides on every map, repeated twice without source changes:

| Opponent | W / D / L | Game points | v2 deliveries | Opponent deliveries | Gift margin |
| --- | --- | --- | --- | --- | --- |
| Astra | **9 / 1 / 2** | **9.5 / 12** | **1094 / 1794** | **957 / 1794** | **+137** |
| Feature challenger v1 | **7 / 2 / 3** | **8 / 12** | **1097 / 1794** | **1046 / 1794** | **+51** |

| Seed | Gifts | v2 Elf vs Astra Goblin | Astra Elf vs v2 Goblin | Outcome | v2 Elf vs v1 Goblin | v1 Elf vs v2 Goblin | Outcome |
| --- | ---: | ---: | ---: | :---: | ---: | ---: | :---: |
| 0 | 46 | 22 | 22 | D | 29 | 26 | W |
| 1 | 92 | 44 | 38 | W | 40 | 40 | D |
| 2 | 64 | 48 | 37 | W | 43 | 43 | D |
| 3 | 89 | 54 | 48 | W | 57 | 50 | W |
| 4 | 135 | 84 | 69 | W | 79 | 64 | W |
| 5 | 89 | 58 | 62 | L | 59 | 66 | L |
| 6 | 120 | 86 | 77 | W | 77 | 75 | W |
| 7 | 272 | 129 | 93 | W | 139 | 113 | W |
| 8 | 187 | 125 | 129 | L | 122 | 140 | L |
| 9 | 230 | 158 | 150 | W | 154 | 149 | W |
| 10 | 240 | 166 | 126 | W | 171 | 147 | W |
| 11 | 230 | 120 | 106 | W | 127 | 133 | L |

Map-equal normalized delivery margins: exactly **902844467/13229187840** against Astra and **89179/3716064** against v1. A win is determined by deliveries, not destroyed gifts or early termination.

## Counter-strategy

### Elf

**Territories, not copied route clusters.** Recursively split gift destinations between farthest graph-distance anchors, balancing each split by its assigned Elf count. Order cargo by isolation plus average remoteness, sacrificing difficult outliers before dense local deliveries. This replaces both opponents' medoid clusters and reversed tour cargo ordering.

**No optional snow.** Preserve delivery speed and avoid revealing private territories through the public snow pattern. Existing map snow remains in the supplied road weights. Both movement graphs apply any public optional tiles correctly.

**Post-block opening race.** After seeing Goblin starts and roadblocks, evaluate a three-delivery nearest-neighbor prefix from every legal starting node. Compare cumulative delivery time against Goblin arrival time; reward safety and discourage crowding. The Elf graph excludes blocks, while the Goblin threat graph retains their shortcuts.

**Loss-budget routing.** Search over legal Elf roads with decaying time-to-interception costs, a finite 70-tick price for each immediately indicated catch, a 14-tick escape penalty, onward delivery distance, reversal cost, and destination persistence. Finite catch costs permit a delivery breakthrough rather than treating every threatened road as forbidden. Empty Elves pull pursuit away from loaded teammates.

### Goblin

**Distributed cumulative cuts.** Rank a bounded road shortlist using public sampled traffic and inverse road weight. Recompute alternate-path costs after each chosen closure. Downweight repeated cut endpoints rather than building one concentrated maze. Every removal preserves connectivity. Goblin travel still uses these roads.

**Facility coverage.** Open Goblin starting facilities greedily to reduce the sum of squared distances to the nearest Goblin, instead of using the opponents' farthest-point/Lloyd starts.

**Adaptive gate assignments.** Predict reachable Elf gates on the pruned Elf graph, using heading, visits, transit timing, and a 30-tick horizon. With one Elf, reserve a direct pursuer and price repeated branches to form a containment net. With multiple Elves, assign distinct gates globally and use hop-based likelihood plus per-Elf crowd costs, avoiding unconditional tail chasers. Direct opposite-road catches take precedence; waits respect the remaining dwell allowance.

**Public empty-cargo inference.** Consecutive observations proving that an active Goblin contacted an Elf without taking a gift identify an empty decoy. Stop assigning hunters to that Elf. No hidden destinations, ownership, carrying counts, opponent source imports, map-seed lookup, or seed-specific table is used.

## Feature compiler

The authoritative strategy selections and tunable numeric policy parameters are in:

* features/elf.feature
* features/goblin.feature

Run npm run generate to compile them. tools/compiler.ts accepts a restricted Gherkin-like grammar, not arbitrary Gherkin or executable text. It validates both complete inputs before tools/generate.ts writes src/generated/policies.ts. The generated module contains numeric configuration **and imported function bindings**; src/strategy.ts invokes these bindings. The selected policy names are not unused metadata. The compiler supports exactly the implementations listed below, and rejects other names rather than silently selecting a fallback.

One matching Feature header is required. Each uniquely named Scenario contains, in order, Given side is SIDE, When phase is PHASE, Then select POLICY, followed by numeric And KEY = VALUE lines. Blank lines and indentation are accepted. Scenario and parameter order may vary. Each required phase and parameter must appear exactly once. Scenario names contain letters, digits, spaces, and hyphens, starting with a letter, at most 101 characters.

| Side / phase | Selection | Required parameters: selected value [accepted range] |
| --- | --- | --- |
| Elf loadout | bisected-cargo | remoteness: 0.35 [0–2] |
| Elf slow_tiles | clear-roads | none |
| Elf elf_starts | prefix-race | depth: 3 [integer 1–10]; safety: 0.8 [0–3]; burst: 1 [0–3]; spacing: 8 [1–40] |
| Elf movement | loss-budget | loss: 70 [0–200]; risk: 18 [0.1–100]; reaction: 5 [0.1–30]; horizon: 24 [1–100]; reversal: 2 [0–40]; onward: 0.2 [0–2]; persistence: 0.97 [0.1–1]; escape: 14 [0–100] |
| Goblin goblin_setup | cumulative-cuts | candidates: 100 [integer 1–300]; samples: 32 [integer 1–64]; traffic: 0.4 [0–2]; repeat: 0.5 [0–5] |
| Goblin movement | gate-swarm | horizon: 30 [1–100]; beam: 24 [integer 1–100]; crowd: 8 [0.1–50]; lateness: 2 [0–10]; early: 0.1 [0–10]; travel: 0.3 [0–10]; forward: 3 [0–10]; visits: 0.1 [0–10]; certainty: 16 [0–100]; decay: 0.15 [0–2]; containment_elves: 1 [integer 0–4] |

Unknown text, phases, policies, parameters, comments, tags, tables, outlines, code, duplicate names/phases/parameters, missing phases/parameters, negative or signed numbers, exponent or hexadecimal notation, leading zeros, nonfinite values, fractional integer parameters, and out-of-range values fail compilation. npm test rejects stale generated output. Numeric parameter bounds are validation limits, not performance guarantees for every allowed combination.

## Validation and commands

Commands executed from this directory:

~~~sh
npm run generate
npm test
tsc --noEmit --typeRoots /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@types
PYTHONDONTWRITEBYTECODE=1 python3 tools/test-audit.py
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/verify-corpus.py
PYTHONDONTWRITEBYTECODE=1 python3 tools/package.py
~~~

The typecheck used existing TypeScript 7.0.2 and existing Node typings without installing dependencies or writing shared directories. With local development dependencies available, npm run typecheck is equivalent. Runtime: Node 26.13.1. The unchanged player kit supplies rules, maps, deadlines, and the engine.

**47 Node tests pass**, including 33 individually named compiler-negative cases, all numeric boundaries, generated-code freshness, both JSONL draft/movement/exit smoke tests, legal move ordering, snow and block semantics, connected roadblocks, public-only Goblin decisions, busy/transiting units, loss-budget behavior, cargo territory/sacrifice order, and conservative empty-cargo inference. **8 Python auditor tests pass**, including malformed JSON, wrong types, missing/noninteger/stale ticks, and schema-valid integral decimals. Typecheck passes.

verify-corpus.py runs this command twice per opponent, using absolute opponent and output paths:

~~~sh
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/run-match.py bot.ts ../astra/bot.ts --seeds 0-11 --log results/verified/astra/run-1/replays
PYTHONDONTWRITEBYTECODE=1 python3 -u tools/run-match.py bot.ts ../feature-challenger/bot.ts --seeds 0-11 --log results/verified/feature-challenger/run-1/replays
~~~

There are **48 distinct halves and 96 executed halves**. For each opponent, both runs have identical complete replay content after removing only the recording timestamp, identical action-stream SHA-256 hashes, and identical results. Candidate and opponent source manifests match before and after verification. The verification script asserts W > L against both opponents.

## Protocol fault evidence

Across both repetitions, v2 answered **67,300 observations with 67,300 matching action ticks**: 16,023 per Astra run and 17,627 per v1 run. All players in these runs had **zero** timeouts, stale/missing ticks, malformed JSON/actions, wrong reply types, wrong move counts, illegal targets, rejected drafts, forced dwell moves, forfeits, or stderr output.

**Timing risk:** v2's largest observed action response was **97.27525000198511 ms**, close to the **100 ms** deadline; its repeat against the same opponent peaked at **8.730832996661775 ms**. This is runner-observed local wall time, not a CPU-cost measurement or sandbox guarantee. Largest observed startup response: **482.9017090014531 ms**; largest draft response: **810.3845840014401 ms**, both below **5000 ms**.

Canonical evidence:

* results/verified/summary.json: exact per-seed scores, aggregate counts, both runs' protocol maxima, action hashes, and replay hashes.
* results/verified/verification.txt: corpus assertions and aggregate results.
* results/verified/source-manifest.json: candidate/opponent SHA-256 manifests.
* results/verified/astra/run-{1,2}/ and results/verified/feature-challenger/run-{1,2}/: command.json, transcript.txt, protocol-audit.json, and 24 full replay files each.
* results/verified/tests.txt, audit-tests.txt, typecheck.txt: local validation evidence.
* results/package.json: root-entry upload-package hash, file list, and extracted-package smoke result.

Exploratory revisions remain separately under results/; only results/verified is the final corpus claim.

## Upload

bot.ts at this directory's root is the source entry. tools/package.py builds **feature-challenger-v2-upload.zip**, with bot.ts at archive root, every imported runtime file beneath it, both feature sources, and the standalone compiler/generator. It excludes replay logs, evaluator scripts, development dependencies, and opponents. It extracts the archive under results/package-smoke and runs both sides before recording the package result.

## Limits and provenance

The final candidate loses spatial seeds **5 and 8** to both opponents, and spatial seed **11** to v1. The fixed corpus was used during development: these wins are not held-out generalization evidence. Optional snow barriers are deliberately forgone. Gate predictions remain approximate; empty-cargo inference recognizes provable node contacts, not every road-crossing contact. It can continue wasting pursuit until a decoy is proved empty. All-pairs graph preprocessing and greedy setup costs still need testing under the site's **1 CPU / 512 MB** limits; the near-deadline local outlier is a real deployment risk. No site upload or unseen-seed performance claim is made.

Generic heap/graph code and protocol types were reused from the supplied candidates; the JSONL wrapper came from Astra, and the audit runner began from v1 before adding action hashes and audit tests. Draft and movement strategies were implemented independently here. Rules, protocol, player-kit README, TypeScript starter, engine collision semantics, and opponent strategies were inspected. No Astra, v1, shared tooling, evaluator, CI, or Git state was modified. Nothing was committed or pushed.
