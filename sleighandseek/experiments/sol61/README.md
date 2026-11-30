# sol61: risk-aware delivery and interception

A self-contained dual-side TypeScript bot. Entry: **bot.ts**. Node 24 or newer runs it directly with native type stripping. Runtime imports use only Node standard-library modules and files below this directory. No dependencies, build, network, shared strategy files, or secret destinations on the Goblin side.

## Strategy

Elf loadout uses graph-distance clustering with a 125% average-count capacity and four medoid passes. Spatial outliers go first in carrying order, making them the first losses on catches. Starts exclude every gift destination and prefer nearby gift clusters with clearance from visible Goblin starts. Routes minimize travel plus short-horizon interception risk, use only currently carried gifts, consider nearby onward destinations, and preserve a target unless another becomes materially better. Opposite-road Goblins, occupied endpoints, exact simultaneous arrivals, future destroy-timer expiry, roadblocks, slow weights, and the remaining tick budget affect choices.

Goblins spread through graph-distance coverage and two sampled medoid passes. Each move prioritizes guaranteed visible opposite-road interception, then coordinated pursuit or endpoint interception. Short forecasts use only public movement history and graph topology; duplicate target pressure spreads the gang across Elves. Busy and in-transit Goblins stay, and an active Goblin at its dwell limit chooses a legal neighbor. The runtime strips Elf carry counts and does not pass gifts or loadout to the Goblin strategy.

Draft replies are conservative: no slow tiles and no roadblocks. All final actions are filtered against the observation's legal targets and echo its integer tick. Errors are written to stderr; a valid observation that triggers an internal error receives a tick-matched stay action.

## Run and focused tests

From this directory:

    node bot.ts
    npm test

The focused suite has eight tests covering heap ordering, weighted distances, slow tiles, blocked roads, loadout legality, safe starts, carrying changes, empty and in-transit units, active versus busy threats, opposite-road interception, pursuit, dwell limits, complete JSONL drafts, nonconsecutive ticks, and independence from injected Elf secrets.

## Player-kit validation

Commands run from the repository root:

    node --test sleighandseek/experiments/sol61/tests/smoke.test.ts
    PYTHONDONTWRITEBYTECODE=1 python3 sleighandseek/sleigh-and-seek-player-kit/play.py sleighandseek/experiments/sol61/bot.ts random --seeds 61 --log sleighandseek/experiments/sol61/results/seed61
    PYTHONDONTWRITEBYTECODE=1 python3 sleighandseek/sleigh-and-seek-player-kit/play.py sleighandseek/experiments/sol61/bot.ts random --seeds 62-72 --log sleighandseek/experiments/sol61/results/seeds62-72
    PYTHONDONTWRITEBYTECODE=1 python3 sleighandseek/experiments/sol61/tests/validate-logs.py sleighandseek/experiments/sol61/results

Results: **8/8 focused tests passed; 12/12 games won against random; 24 halves; 0 forfeits; 94,241 logged unit actions checked legal.** All twelve map-kind/team-size combinations were covered. Elf delivered **1,846/1,890 gifts (97.67%)**; random Elf delivered **24/1,890** against this Goblin. Fixed seed 61: **71/78 versus 0/78**.

Machine-readable evidence: **results/summary.json**. Full replay logs are compressed as **results/**/*.json.gz**; decompress an individual file to use the checked-in replay viewer. The log validator reads either compressed or uncompressed logs. It checks recorded moves, not raw process timing; no timeout count is claimed.

Strict typecheck passed using already installed local Node declarations:

    tsc --noEmit --strict --target es2023 --module nodenext --allowImportingTsExtensions --typeRoots /opt/homebrew/lib/node_modules/@earendil-works/pi-coding-agent/node_modules/@types --types node sleighandseek/experiments/sol61/bot.ts sleighandseek/experiments/sol61/tests/smoke.test.ts

The first typecheck without an explicit type root could not find local Node declarations; no dependency was installed. Execution validation used Node 26.13.1 and Python 3.15.2 locally, not the site's Node 24 container. Seed 61 was repeated with identical scores. A synthetic 1,500-node, approximately 24-neighbor weighted-graph probe took 407.36 ms to warm distances, 7.07 ms for the 32-Goblin draft, at most 6.67 ms per four-Elf decision and 0.97 ms per 32-Goblin decision across ten calls, with 87.90 MB process RSS. These local measurements are not site timing guarantees; evidence is in results/performance.txt.

## Known weaknesses

Risk is based on earliest reachable Goblin times, not a joint opponent-policy search; it may overestimate threats and spend too long detouring. Gift clustering and greedy target selection are not globally optimal tours; eight gifts remained at the time limit across seeds 61 and 72. Public topology does not uniquely determine an Elf's next turn, so speculative interception can miss, and Goblins cannot identify empty-handed decoys. Slow tiles and roadblock capacity are deliberately unused. Random-opponent wins do not establish strength against the built-in smart bot or other candidates.

## Upload artifact

**results/sol61.zip** contains only **bot.ts**, **package.json**, **README.md**, and **src/**, with **bot.ts** at the archive root. Tests and replay evidence are excluded. No commit or push was performed.
