<!-- Source: https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules -->
<!-- Retrieved through Crest MCP. -->

# 🛷 Sleigh & Seek

[Leaderboard](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/)

·

[Tournament](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/tournament)

·

[Games](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/games)

·

[Replay viewer](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/replay)

·

[Docs](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs)

·

[Team Miraculous-SDK](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/team)

·

[Miraculous-SDK](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/account)

Log out

[Start](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs)

[Rules](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules)

- [The map](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#the-map)
- [Before the first tick: the draft](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#before-the-first-tick-the-draft)
- [Moving](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#moving)
- [Catching](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#catching)
- [Halves and games](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#halves-and-games)
- [Faults](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#faults)
- [Practice](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#practice)
- [Tournament](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#tournament)
- [Worth knowing](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/rules#worth-knowing)

[Bot protocol](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol)

[Sandbox and languages](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits)

## Rules

Two sides play on a map of nodes joined by roads. The **Elves** deliver gifts; the **Goblins** try to stop them. Every unit moves at the same time, one tick at a time. Both sides see everything, with one exception: **only the Elves know where the gifts go.**

In the story's words: a town is a map, a house is a node, and a turn is a tick.

### The map

- Roads go both ways. A road's **weight** is the number of ticks it takes to walk.
- No two maps are alike: an open grid, a grid with walls, or a spatial map with roads of different lengths; 1 to 4 Elves; 400 to 1500 nodes; and Goblins, gifts and time to match. Your bot gets every number in `init.static`.
- The Elves start with every gift. Each gift has a destination node of its own; no two gifts share one. Only the Elf carrying a gift can deliver it.
- Both sides see every unit, the roadblocks and the Goblins' timers. The destinations are the only secret: the Goblins never see them.

#### How each map is drawn

Every map is drawn at random from its seed, in this order: first its kind and its number of Elves, then its size, then counts that follow from those. Practice uses 12 maps, one of each kind and number of Elves.

settinghow it's drawn  `kind, n_elves`seed % 12 picks one of 12: an open grid, a grid with walls, or a spatial map (points joined to their nearest neighbours), with 1, 2, 3 or 4 elves `n_nodes`400-1500 tiles (nodes), drawn log-uniformly `n_goblins`for one elf 5 + log2(n_nodes / 100), at most 8; times 0.9 (grids) or 1.4 (spatial maps) x elves^0.75; then x0.75 to x1.33; at least one more than the elves, at most 32 `n_gifts`22 x (n_nodes / 100)^0.45 per elf, x0.80 to x1.25, at most half the tiles `n_roadblocks`2% of the tiles `grid_snow, slow_ticks`grids: 10-35% of the tiles are snow; a road touching snow takes 8, 12 or 16 ticks `grid_walls`grids with walls: 15-35% of the tiles, in 1x1, 2x2 or 3x3 blocks `spatial_k, max_weight`spatial maps: 3-12 roads to the nearest points per point, each taking 1 up to 8, 12 or 16 ticks `n_slow_tiles`2%-8% of the tiles: the most slow tiles the Elf may place; a road touching one takes at least slow_ticks: the snow ticks on grids, the longest road (max_weight) on spatial maps `t_max`40 (grid), 50 (walls) or 60 (spatial) x sqrt(n_nodes) ticks, +25% per elf after the first `destroy_ticks, goblin_max_dwell`3 and 3, on every map `slow_tiles_when`loadout, on every map: the Elf places the slow tiles in draft step 2, right after its loadout `tick_timeout_ms, handshake_timeout_ms`100 and 5000 on every map: the deadlines for each move and for start-up and the pre-game

### Before the first tick: the draft

The sides set up in four steps. Each step sees the steps before it, except the loadout: the Goblins never see that.

- **Elves: the loadout.** Decide which Elf carries which gifts, and in what order. On a catch, the Goblin takes the first gift in the list. An Elf may carry nothing, as a decoy.
- **Elves: slow tiles.** Pick up to `n_slow_tiles` nodes. A road touching one takes max(its weight, `slow_ticks`) ticks to walk, for everyone (`init`'s graph gives the roads' own weights: apply the tiles yourself). Nobody has a start yet, so the Elves place them knowing only their loadout.
- **Goblins: starts and roadblocks.** Pick a start node for each Goblin, and up to `n_roadblocks` roads to block. A roadblock closes a road **for Elves only**; Goblins walk through it. The roads left open must still connect the whole map.
- **Elves: starts.** Seeing the Goblins' starts and roadblocks, pick a start node for each Elf: any node except a gift's destination. An Elf that starts on a Goblin is caught on the first tick.

Units may share a node. A late or illegal choice gets the default instead: a seeded random loadout (each Elf's gifts in id order), no slow tiles, the map's own start nodes, or no roadblocks.

### Moving

- Each tick, every unit standing on a node either stays or moves to a neighbour. Your observation lists the neighbours it may move to as `legal_targets`.
- A unit that moves walks the whole road, `weight` ticks, and decides again only when it arrives. There is no turning back halfway.
- Elves can't take a roadblocked road; `legal_targets` already leaves those out.
- **No camping:** a Goblin may stand still on a node for at most `goblin_max_dwell` ticks in a row. After that, a "stay" or an illegal move becomes a move to its lowest-numbered neighbour: once its `dwell` in the observation has reached `goblin_max_dwell`, it moves this tick. Ticks spent destroying a gift don't count.

### Catching

- A Goblin **catches** an Elf when both are on the same node in the same tick. A unit counts as on the node it starts the tick on and on the node it arrives at. So a Goblin arriving where an Elf stands catches it, even if the Elf is just leaving.
- **Roads are dangerous:** a Goblin also catches an Elf walking the same road the other way, where they meet or pass each other. Swapping the two ends of a 1-tick road counts too. Walking the same way never catches.
- A catch costs the Elf **one** gift: the first in its carrying list (`carrying` in the Elf's observation). The Elf is free at once and goes on with the rest.
- **Catches come before deliveries:** an Elf caught as it arrives at a destination first loses its first gift, then delivers whatever it still carries for that node.
- The Goblin then destroys the gift. That takes `destroy_ticks` ticks, and it catches no one meanwhile (its `destroy_timer` in the observation: above 0 it is busy this tick, at 0 it catches again):
- after a catch on a node, it destroys the gift there, in the `destroy_ticks` ticks after the catch;
- after a catch on a road, it first walks to the road's end, catching no one on the way or where it arrives, then destroys the gift there, in the `destroy_ticks` ticks after it arrives.
- If several Goblins catch an Elf in the same tick, each takes one gift, in a fixed (seeded) order. A Goblin that finds the Elf empty-handed takes nothing.

### Halves and games

- A gift is **delivered**, 1 point for the Elves, the moment its Elf arrives at its destination.
- The Elves have until the end of the night: a **half** (one side's turn on a map) ends after `t_max` ticks, or as soon as every gift is delivered or destroyed.
- A **game** is one map played by both sides: two halves on the same map, gifts and seed, your bot the Elves in one and the Goblins in the other. Whoever delivered more as the Elves wins the game; equal is a draw.

### Faults

- A late or malformed move only makes your units stay for that tick.
- A bot that crashes or breaks the protocol badly **forfeits** (the protocol's "Timeouts and faults" lists the cases), and the half ends at once:
- an Elf that forfeits keeps the gifts it delivered before;
- a Goblin that forfeits gives the Elves every gift not destroyed yet.

### Practice

Every team plays one game against each built-in bot (heuristic, reference, smart) on each practice map. The leaderboard ranks by:

- **points** per game: a win 1, a draw ½;
- then the **margin**: your gifts delivered as the Elves minus the built-in bot's, as a share of the map's gifts, averaged over the games. Every map counts the same, however many gifts it has.

### Tournament

There will be a tournament for the final submissions.

### Worth knowing

- Goblins can't see the destinations, but they see where the Elves walk: a straight route gives a destination away, so Elves may feint, and Goblins may read the route.
- The game itself is deterministic: the seed fixes the map and everything the rules leave to chance, so the same decisions on the same seed play the same game. Bots needn't be: one that uses random numbers or the clock, or is late now and then, can play the same seed differently. The player kit's `--seeds` plays a seed again.
