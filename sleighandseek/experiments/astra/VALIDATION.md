# Astra retry validation

Output: `/Users/I525746/development/work/miraculous-sdk/sleighandseek/experiments/astra/`
Entry: `bot.ts`; run with `node bot.ts` on Node 24 or newer. Runtime imports are entirely under `src/`; there are no third-party dependencies.

## Scope

The retry found an existing complete candidate. The direct owner confirmed exclusive Astra ownership and instructed preservation. Reviewed every runtime file and the tests; no concrete runtime correction was necessary. This retry added only validation evidence under this directory. No shared bot, evaluator, champion, CI, or Git state was changed; nothing was committed or pushed.

Inspected the supplied site rules, protocol, sandbox limits, player-kit README and protocol, shared starter files, the checked-in TypeScript starter, and the player-kit runner/game-loop implementation.

## Strategy

Elf: deterministic weighted graph distances, balanced graph-distance gift clustering, nearest-neighbor routes with 2-opt improvement, reverse carry order, and safe starts away from Goblins and every gift destination. Slow tiles target high-traffic approaches outside the protected route spine, so their added weights do not lengthen the planned pre-roadblock inter-gift paths. During play, danger-weighted shortest paths avoid observed opposing-road traffic and coordinate through separate gift regions.

Goblin: public-state-only coverage starts use graph-distance cells. Roadblocks rank useful detours by sampled traffic; each addition is accepted only if an alternate endpoint path remains, preserving full Elf connectivity. Chasing assigns separate Goblins to Elf endpoints and likely exits, counters oncoming road traffic, and obeys destruction timers and dwell limits. No destination or carrying fields are required or read for the Goblin side.

Both sides emit JSONL, return one legal target or null per observed unit in order, echo action ticks, and reserve stderr for diagnostics.

## Commands and results

Commands ran from the repository root with Node `v26.13.1` and Python `3.15.2`:

```sh
node --test sleighandseek/experiments/astra/test/*.test.ts
PYTHONDONTWRITEBYTECODE=1 python3 sleighandseek/sleigh-and-seek-player-kit/play.py sleighandseek/experiments/astra/bot.ts random --seeds 0,5,10 --log sleighandseek/experiments/astra/validation/retry-replays
PYTHONDONTWRITEBYTECODE=1 python3 sleighandseek/sleigh-and-seek-player-kit/play.py sleighandseek/experiments/astra/bot.ts random --seeds 0-11
```

- Eight tests passed, including separate Elf and Goblin process-level JSONL smoke tests. Coverage includes action tick echo, output silence after game-over, transit handling, my-unit order, secret-free Goblin input, legal drafts, weighted paths, bridge preservation, and connected roadblock selection.
- Fixed seeds 0–11 cover all twelve map-kind/Elf-count combinations, 429–1492 nodes: twelve wins, zero draws, zero losses, and no forfeits in 24 halves. Astra delivered 1770/1794 gifts (98.66%); random delivered 37/1794 against Astra Goblins.
- Seeds 0, 5, 10 were also replay-recorded. Scores were 46 vs 0, 89 vs 2, and 236 vs 6. All six fresh replays exactly match the existing replays in frames and results.
- An independent replay audit checked 21,480 candidate move entries across 2,443 action ticks: all non-null moves were adjacent and, for Elves, unblocked. Draft checks confirmed complete Elf loadouts, legal Elf starts, roadblock budgets, and full remaining connectivity. All six recorded halves have `forfeit: null`.

Evidence:

- `validation/retry-smoke.txt`
- `validation/retry-player-kit.txt`
- `validation/retry-all12.txt`
- `validation/retry-audit.txt`
- `validation/retry-replays/*.json`

## Known limits

Only random opponents were tested. Results do not establish strength against the site built-ins or competing candidates. Runtime tests used local Node 26, not the site Node 24 container; the code uses erasable TypeScript and Node standard-library features supported by Node 24. The player-kit runner silently turns per-tick timeouts into stays, so no-forfeit results do not prove zero timeouts.

Slow-tile placement protects routes before Goblin roadblocks; later blocks and evasive rerouting can invalidate that advantage. Roadblock traffic and Elf intent estimates are heuristic rather than adversarial search. Goblins deliberately cannot detect empty Elf carrying lists from private fields, so decoys can waste pursuit. Drafts precompute all-pairs distances; local near-maximum maps completed, but sandbox CPU timing remains unmeasured.

No blocker remains for handoff. Further strength testing against informed opponents and a Node 24 sandbox run remain optional follow-up work.
