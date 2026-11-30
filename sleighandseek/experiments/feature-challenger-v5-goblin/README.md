# Feature Challenger V5 Goblin

The root entry is `bot.ts`; run it with Node 24. Runtime uses only Node standard-library readline and local TypeScript modules. Input and output are JSONL; diagnostics go only to stderr. The side comes from `init.static.side`, and every action echoes its observation tick.

## Strategy

Elf execution and feature rules remain byte-identical to V4: balanced insertion routes, isolated-gift sacrifice ordering, concealed clear slow tiles, safe burst starts, and all-goal threat-aware delivery routing.

Goblin keeps V4 weighted graph distances, detour roadblocks, opening coverage, trajectory forecasts, and global distributed assignment. It adds conservative public empty-cargo inference: consecutive observations must show an active Goblin sharing a node occupied by an Elf during the preceding tick, with no destruction timer before or after. Only then is the permanently empty Elf excluded from forecasts and immediate pursuit. Missing observations, busy hunters, and mid-road endpoints are not witnesses.

The compiled feature parameter `max_empty_elves = 2` limits this change to one- and two-Elf games. Three- and four-Elf games retain V4 behavior because unrestricted decoy exclusion caused individual-seed regressions, including held-out maps. No map seed, opponent identity, gift destination, carrying count, owner, or private loadout is consulted.

## Compile and test

`node tools/generate.ts` compiles the strict feature grammar to `src/generated/feature-config.ts`. Runtime never reads feature text. `npm run typecheck -- --typeRoots <installed-Node-typing-root>` and `npm test` check types, algorithms, feature validation, public-input boundaries, Elf byte parity, protocol, and a 1500-node workload. `PYTHONDONTWRITEBYTECODE=1 python3 tools/test-gate.py` tests the acceptance verifier.

## Acceptance

`PYTHONDONTWRITEBYTECODE=1 python3 tools/verify-results.py 02-safe` checks all eight opponents on seeds 0–11 and V3 on seeds 12–23. Each individual seed must concede no more than V4. Every Elf result, action hash, and replay state must match V4. All source manifests, protocol replies, and deadlines must be valid, and Astra/V1/V2/V3 must include at least one improved opponent.

`results/01-empty-*` retains the inherited unrestricted experiment and is not accepted evidence for the final candidate. `results/02-safe-*` holds source snapshots, opponent hashes, commands, full replays, transcripts, and audits for the capped candidate. `results/acceptance.json` records the final strict gate. No upload is performed.

## Package

`PYTHONDONTWRITEBYTECODE=1 python3 tools/package.py` creates `candidate-upload.zip` and smoke-tests both sides after extraction inside this candidate directory. `PYTHONDONTWRITEBYTECODE=1 python3 tools/test-package.py` checks hashes, root entry, contained imports, package limits, and fresh feature compilation.

## Limits

Empty inference is intentionally conservative and does not recognize failed mid-road catches. The optimized policy is disabled for three- and four-Elf games. Opening coverage and weighted ETAs are inherited, not newly improved. Corpus success is not a guarantee against unseen strategies or maps; public destinations remain unknown.
