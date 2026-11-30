# Opus 5.5 v2 — sleigh-squeeze

A self-contained TypeScript bot for both Elf and Goblin. Runs directly on Node 24
or newer with no runtime dependencies or build step. Entry point: `bot.ts`.

## Run and develop

From `sleighandseek/`:

```sh
# Official runner: twelve fixed maps, each played with roles swapped.
python3 sleigh-and-seek-player-kit/play.py \
  experiments/opus5.5-v2/bot.ts experiments/feature-challenger-v5-goblin/bot.ts \
  --seeds 0-11

# Development-only type check; requires tsc on PATH, no npm install needed.
tsc -p experiments/opus5.5-v2/tools/tsconfig.json

# Parallel benchmark using the official engine; one worker avoids load contention.
python3 experiments/opus5.5-v2/tools/bench.py match \
  experiments/opus5.5-v2/bot.ts experiments/feature-challenger-v4/bot.ts \
  --seeds 0-11 --jobs 1

# Upload archive: bot.ts at the root plus src/*.ts, excluding tools and results.
python3 experiments/opus5.5-v2/tools/pack.py --out /tmp/opus5.5-v2.zip
```

From this directory, `npm start` runs the JSONL entry and `npm run typecheck`
checks types. `node bot.ts --greedy` selects the bundled baseline. Optional
`key=value` arguments override tuning parameters. `SNS_DEBUG=1` enables stderr
logging; `SNS_STATS=<file>` appends per-half statistics.

## Strategy

The Elf partitions gifts into balanced graph-distance clusters and sacrifices
isolated cargo first. V2 uses finite catch costs to trade some cargo for faster
delivery rather than insisting on the fewest possible catches. It replans with
Goblin occupancy fields, escape territory, target persistence and configurable
reversal penalties.

The Goblin spreads its starts, chooses connected traffic-based roadblocks and
coordinates pursuit to squeeze Elf escape regions. V2 also rewards guaranteed
opposite-road catches. Optional detour-weighted roadblocks are available through
tuning; the default remains betweenness-based.

Runtime modules are in `src/`; the JSONL loop is in `bot.ts`. Development tools
are in `tools/`, including a Node type shim, benchmarking, catch inspection and
packaging. No shared engine or other experiment is modified by this package.

## Recorded results

All comparisons below used Node **24.18.0**, seeds **0–11**, the unmodified
official `play.py` runner and role-swapped games. Runtime source snapshots and
hash manifests identify the exact tested versions.

| Opponent | V2 wins / draws / losses | V2 delivery margin |
| --- | --- | ---: |
| Astra | 12 / 0 / 0 | +203 |
| Feature challenger | 12 / 0 / 0 | +142 |
| Feature challenger v2 | 12 / 0 / 0 | +169 |
| Feature challenger v3 | 7 / 1 / 4 | +24 |
| Feature challenger v4 | 7 / 0 / 5 | +21 |
| Kit Fox snapshot | 11 / 0 / 1 | +198 |
| Opus 5.5 v1 | 7 / 0 / 5 | +68 |
| sol56 | 12 / 0 / 0 | +612 |
| sol61 | 12 / 0 / 0 | +384 |
| Feature challenger v5 Goblin | 7 / 0 / 5 | +14 |

The nine-opponent suite totaled **92 wins, 1 draw and 15 losses**. Kit Fox changed
while that suite ran; its result describes the frozen snapshot, not later edits.

Against v5, V2 delivered **1,038** gifts versus **1,024**. A second complete run
produced identical scores and all **24 replay halves matched**, excluding only
timestamps. Neither run had a forfeit. The current runtime matches those tested
source hashes.

`results/` contains per-seed scores, transcripts, commands, source archives and
manifests. Compressed replay files (`*.json.gz`) are ignored by repository rules
and remain local; replay-comparison records are included. Historical commands
retain their original local paths. To reproduce elsewhere, use the relative
commands above or extract the recorded source archives.

No independent per-response timeout audit was collected for these official-runner
runs: zero forfeits does not prove zero timeouts. This fixed development corpus
is not an unseen-map, full round-robin, Linux sandbox or tournament guarantee.
No site upload was performed.
