# Sleigh & Seek bot plan

One TypeScript bot (`bot/`) that plays both sides. It runs on Node 24 with no dependencies, the same
way the site runs it (`node bot.ts`).

## 1. What wins

- A game is one map played twice with the sides swapped. **We win if our Elves deliver more than the
  opponent's Elves did against our Goblins.** Elf strength and Goblin strength count the same.
- Practice ranks by points (win 1, draw ½) and then by delivery margin as a share of the map's gifts.

## 2. Mechanics that shape the algorithm

These are read from `sleigh-and-seek-player-kit/game/engine.py`.

- **Occupancy.** In each step a unit occupies the node it starts the step on and the node it arrives
  at; a unit in the middle of a road occupies no node. A Goblin catches an Elf when they share an
  occupied node in the same step, or when they cross on the same road going opposite ways.
- **Timing.** Say the Elf is on node `y` at state `S`, having just arrived. It occupies `y` in step
  `S-1` (arriving) and step `S` (leaving). Let `G(y)` be the earliest step in which any Goblin could
  occupy `y`. The Elf is safe at `y` exactly when `G(y) > S`.
- **Earliest Goblin occupancy, `G_i(x)`**, relative to the current tick, with `D` = distance in ticks:

  | Goblin state | `G_i(x)` for x ≠ source | `G_i(source)` |
  |---|---|---|
  | active, on node `p` | `D(p,x) - 1` | 0 |
  | walking to `to`, `r` ticks left | `r - 1 + D(to,x)` | `r - 1` |
  | destroying on `p`, timer `k` | `k - 1 + D(p,x)` | `k` |
  | caught on a road: walks `r` ticks, then destroys for `k` | `r + k - 1 + D(to,x)` | `r + k` |

- **Safe path.** A path is catch-proof against every Goblin strategy if every node on it, the
  destination included, satisfies `G(y) > departure time`. Road crossings are covered by the node
  condition, except an Elf may never enter a road that a Goblin is already walking toward it.
- **Adjacent Goblin.** A Goblin one 1-tick road away (`G = 0`) catches the Elf this step whatever the
  Elf does.
- **A catch costs one gift**, the first in the carry list. The Goblin is then inert for
  `destroy_ticks` (3). A catch on an Elf that carries nothing does nothing at all.
- **Committed walks.** Neither side can turn back on a road. An Elf walking a road with `r` ticks left
  is caught at its arrival node by any Goblin within `r + 1` ticks of it.
- **No camping.** A Goblin may stay still for at most 3 ticks; after that a stay becomes a move to its
  lowest-numbered neighbour.
- **Scale.** 400–1500 nodes, 1–4 Elves, 4–32 Goblins, about 40–75 gifts per Elf (destinations cover
  10–20 % of the nodes), and plenty of time (`t_max` is 800 to 2700+ ticks). **Catches, not time,
  limit the score.**

## 3. Architecture (`bot/`)

| File | Role |
|---|---|
| `bot.ts` | protocol loop: reads JSON lines, dispatches, never crashes, always echoes the tick |
| `src/graph.ts` | CSR graph, weights with slow tiles and roadblocks, bucket-queue (Dial) shortest paths, all-pairs distances (Uint16) |
| `src/fields.ts` | Goblin occupancy fields `G`, Elf arrival fields `E`, shared state parsing |
| `src/elf.ts` | Elf draft (loadout, slow tiles, starts) and per-tick moves |
| `src/goblin.ts` | Goblin draft (starts, roadblocks) and per-tick moves |
| `src/greedy.ts` | a simple baseline on both sides, for benchmarking (`--greedy`) |
| `src/params.ts` | tuning overrides for experiments (`node bot.ts key=value ...`); the defaults are what plays |

- **Up-front work.** All-pairs distances are computed during the 5 s draft steps, never on a tick:
  - the Elf computes its own and the Goblins' distances in `elf_starts`;
  - the Goblins compute both in `goblin_setup`.
- **Per-tick work** is O(Goblins × n) lookups, well under 100 ms.

## 4. Elf strategy

1. **Loadout.** Split the destinations into balanced, compact clusters (k-medoids on graph distance),
   one cluster per Elf. In each carry list, put the hardest gifts first (isolated, or on slow roads):
   those are the ones a catch takes.
2. **Slow tiles.** None: they slow both sides and leak information.
3. **Starts.** After seeing the Goblins, pick for each Elf the non-destination node that maximizes the
   size of its safe Voronoi region plus a bonus for its own destinations inside that region.
4. **Each tick, for each Elf on a node: a least-risk search.** A Dijkstra over (number of Goblins that
   could catch, ticks), in that order:
   - Each path carries a bitmask of the Goblins able to reach one of its nodes in time, so a Goblin
     counts once. After a catch it is busy destroying.
   - A virtual root stands for "wait one tick here".
   - A road a Goblin is walking toward the Elf adds that Goblin.
   - **Slack beyond the horizon.** The first road, the one the Elf commits to now, is judged worst-case.
     A later path node reached at time `t > H = 8` is judged as if reached at `t − 2·(t − H)`. The Elf
     replans every tick, so distant threats are handled when they get close.
   - **Mode A (deliver).** Among own destinations with no more risk than nothing-can-avoid, take the
     soonest. It is penalized if it is a trap (fewer than 12 nodes left to escape to) and gets
     hysteresis toward the previous target.
   - **Mode B (evade).** Choose a terminal by fewest catches first, then by:
     - a large bonus (1000) if it is an own destination, since it delivers;
     - region size after arriving (own destinations count extra);
     - travel time.

     Staying is scored over `max(quickest road, destroy_ticks + 1)` ticks, counting the repeat catches
     of Goblins whose destroy timers run out. An Elf must not sit among Goblins destroying its gifts.
5. **Elves with no gifts left** just evade, to keep drawing Goblins.

## 5. Goblin strategy

1. **Starts.** Spread the Goblins with farthest-point seeding, then Lloyd iterations minimizing the sum
   of squared distances to the nearest Goblin.
2. **Roadblocks.** Greedily block the roads with the highest Elf edge betweenness (Brandes, 64 sampled
   sources, recomputed after each pick), keeping the map connected. Worth about 2 points of Elf
   delivery.
3. **Each tick:**
   - Compute each Elf's arrival field `E_j` (accounting for a committed walk).
   - Each Goblin is assigned to an Elf, with balanced quotas; Elves known to be empty are dropped.
   - Sequential best response over 2 passes. Each Goblin picks the move (respecting the dwell rule)
     that minimizes the total size of the regions the Elves reach first, `E_j(x) < G(x)`. A
     guaranteed catch gets a large bonus.
   - **Heading.** Region nodes ahead of an Elf's heading (on a shortest path from its last node
     through its current one) weigh 4×.
   - **Tie-break.** A Goblin that can't change any region heads for the part of its Elf's region where
     it is furthest ahead of the other Goblins. That encircles the Elf instead of trailing it in a
     conga line, which can never catch. This was worth 4 points.
4. **Inference.** If an active Goblin shares a node with an Elf and no gift starts being destroyed,
   that Elf carries nothing; ignore it from then on.
5. **Setup budget.** About 0.9 s on the heaviest maps (1500 nodes, 32 Goblins), with wall-clock
   deadlines well inside the 5 s step.

## 6. Evaluation loop

- `tools/bench.py` runs many seeds in parallel through the kit's own engine and the same subprocess
  runner as the site. It reports the delivered share per side, by map kind and Elf count, plus
  timeouts and forfeits. The bot is deterministic, so `--rng` makes A/B tests exact.
- **Opponents:** `random`, the `--greedy` baseline, and frozen copies of earlier versions
  (`tools/snapshots/`).
- **Rule:** keep a change only if it improves the margin over many seeds (both sides vs the previous
  version) and never adds a timeout or a forfeit.
- **Model check:** the Elf counts catches on steps its model called safe. This has stayed at 0 against
  every Goblin.

### Results log (36-map matches unless noted, margin = our Elf share − theirs)

| Version | Change | Result |
|---|---|---|
| v1 | first complete bot | beats greedy 24–0, +53 % |
| v2 | least-risk search, stay-risk horizon | beats v1 35–1, +15.7 % |
| v3 | Goblin advantage tie-break, roadblock tuning | v2 Elf 44.2 % → 39.9 % against it |
| v4 | Elf slack beyond an 8-tick horizon | beats v3 34–2, +11.3 % |
| v5 | evasion prefers delivering terminals (`e.dw=1000`), Goblin heading weight | beats v4 27–2–7, +5.2 % |

Against the baselines, v5's Elf delivers about 99 % against random Goblins and about 90 % against
greedy ones. The greedy Elf delivers about 28 % against our Goblins.

## 7. Roadmap

1. Walls maps with 1 Elf are the weakest (about 25 %). The Elf gets trapped in pockets whose exits are
   slow snow roads. Needs exit awareness: avoid pockets when Goblins can close their exits.
2. Goblins infer likely destinations from Elf headings beyond the current one-step heading weight.
3. Experiments with a decoy Elf on 3–4 Elf maps, and with slow tiles as moats.
4. Lookahead for the Elf (2-ply against predicted Goblin replies), since ticks use under 20 ms of the
   100 ms.

## 8. Upload checklist

- `python3 tools/pack.py` writes `dist/sleigh-squeeze.zip`: `bot.ts` at the root plus `src/*.ts`, no `package.json`.
- On the site: language TypeScript, entry file `bot.ts`.
- Before uploading, run a full `bench.py` pass on Node 24: no timeouts (max tick time logged), no
  forfeits.
