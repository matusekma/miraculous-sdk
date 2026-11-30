# Opus 5.5 v1 — sleigh-squeeze

Self-contained snapshot of the dual-side TypeScript bot from the `opus-5.5-v1`
worktree. Entry point: **`experiments/opus5.5-v1/bot.ts`**. All nine runtime source
files are byte-for-byte identical to the bot evaluated against feature-challenger-v4.
The original worktree is retained; no other experiment or shared engine is changed.

## Run

Requires Node 24 or newer; no runtime dependencies or build step. From
`sleighandseek/`:

```sh
# Play both sides against random on twelve new maps.
python3 sleigh-and-seek-player-kit/play.py experiments/opus5.5-v1/bot.ts random

# Repeat the fixed-seed comparison, with roles swapped on every map.
python3 sleigh-and-seek-player-kit/play.py \
  experiments/opus5.5-v1/bot.ts experiments/feature-challenger-v4/bot.ts \
  --seeds 0-11 --log experiments/opus5.5-v1/results/rerun-v4/replays

# Type-check with the development-only Node shim; no npm install needed.
tsc -p experiments/opus5.5-v1/tools/tsconfig.json
```

From this experiment directory, `npm start` runs the JSONL bot and
`npm run typecheck` runs the same type-check command (requires `tsc` on PATH).
`node bot.ts --greedy` selects the bundled baseline. `SNS_DEBUG=1` enables stderr
logging; `SNS_STATS=<file>` appends per-half statistics.

## Files and strategy

| File | Role |
| --- | --- |
| `bot.ts` | JSONL protocol loop and side dispatch |
| `src/graph.ts` | Weighted graph, all-pairs distances and edge betweenness |
| `src/fields.ts` | Goblin occupancy and Elf arrival models |
| `src/elf.ts` | Clustered loadout, starts, least-risk delivery and evasion |
| `src/goblin.ts` | Coverage starts, roadblocks and region-squeeze pursuit |
| `src/greedy.ts` | Optional baseline |
| `src/params.ts` | Command-line tuning overrides |
| `src/protocol.ts`, `src/util.ts` | Types, timing, logging and statistics |

[PLAN.md](PLAN.md) preserves the original design notes and historical tuning log.
Its `bot/`, `tools/bench.py`, `tools/snapshots/` and packaging references describe
the original worktree layout, not tools bundled with this snapshot. The historical
internal v1–v5 labels are tuning iterations, not separate `opus5.5` experiments.
Use the commands above for this experiment.

## Recorded comparison against feature-challenger-v4

Seeds **0–11**, twelve complete games / twenty-four halves, Node **24.18.0**,
unchanged player-kit rules and deadlines. Results are from the original worktree
entry; source hashes verify that this copied entry and its modules are identical.

**Opus: 3 wins, 1 draw, 8 losses; 897 versus 1,027 Elf deliveries, margin −130.**
There were 1,794 gifts available to each bot across the corpus.

| Seed | Opus deliveries | v4 deliveries |
| --- | ---: | ---: |
| 0 | 20 | 20 |
| 1 | 32 | 39 |
| 2 | 18 | 33 |
| 3 | 55 | 46 |
| 4 | 72 | 68 |
| 5 | 37 | 52 |
| 6 | 71 | 79 |
| 7 | 112 | 147 |
| 8 | 116 | 114 |
| 9 | 114 | 150 |
| 10 | 128 | 152 |
| 11 | 122 | 127 |

Both bots had zero recorded timeouts, forfeits, protocol faults or stderr output.
Maximum action response: **17.48 ms Opus**, **7.14 ms v4**, below the 100 ms
deadline. Opus recorded zero unexpected catches in its safety model. This is one
local fixed-corpus run, not a guarantee of tournament or sandbox performance.

[results/vs-feature-challenger-v4/summary.json](results/vs-feature-challenger-v4/summary.json)
and that directory retain the transcript, protocol audit, statistics, source
manifests and source archives. Historical command/audit paths are preserved as
recorded. The 84 MB of full replay JSON files are not duplicated here; they remain
in the original `opus-5.5-v1/sleighandseek/results/vs-feature-challenger-v4-20261130-131849/replays/`
worktree directory.

For upload, archive only `bot.ts` and `src/*.ts`, with `bot.ts` at the ZIP root;
exclude development tools, design notes and results. No upload was performed.
