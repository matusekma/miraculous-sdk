<!-- Source: https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol -->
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

[Bot protocol](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol)

- [A half, message by message](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#a-half-message-by-message)
- [Timeouts and faults](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#timeouts-and-faults)
- [Determinism](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#determinism)
- [Slow tiles](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#slow-tiles)
- [Message reference](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#messages)
- [Shared types](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#types)

[Sandbox and languages](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/limits)

## Bot protocol

Your bot is a program that reads **one JSON object per line** on stdin and writes **one JSON object per line** on stdout, flushing after every line. Every message has a `type`. Use stderr for your own logs: anything else on stdout breaks the stream. The starter kits already do all of this.

Every message and every field is described in `protocol/messages.schema.json` (JSON Schema), with an example of each. The docs page shows it as the message reference, and any JSON Schema validator can check your bot's replies against it.

### A half, message by message

A new process of your bot plays each half, as one side: `init` says which.

when the engine sends your bot answers     start `init`: the map and the rules `ready`, within 5 s   draft step 1, Elf `loadout` `loadout`: who carries which gifts   draft step 2, Elf `slow_tiles` `slow_tiles`: where its slow tiles go   draft step 3, Goblin `goblin_setup` `goblin_setup`: starts and roadblocks   draft step 4, Elf `elf_starts`: the Goblins' choices `elf_starts`: the Elves' starts   every tick `obs`: what your side sees `action`: one move per unit, within 100 ms   end `game_over`: how the half ended nothing: exit (still running a moment later, it is stopped)

- **Start:** `init` carries the whole graph once; later messages don't repeat it, so keep it. Do slow set-up work (distances between nodes, say) before you answer `ready`: the first tick has only 100 ms like every other.
- **The draft:** each step has 5 s (`handshake_timeout_ms`). A step sees the other side's earlier choices, except the loadout, which the Goblins never see. The rules say what's legal.
- **Ticks:** answer every `obs` with an `action` that echoes its `tick` and lists one move per unit in `my_units` order: a node from that unit's `legal_targets`, or `null` to stay.
- **Secrets:** only the Elf gets the gift destinations (`gift_dests`, and `dest` in its gifts) and the loadout (`carrying`, `owner`, `carry_count`). The Goblins never do.

### Timeouts and faults

The game never waits on a broken bot.

what your bot does what happens     answers an `obs` late (after 100 ms) its units stay this tick; the late answer is skipped   sends malformed JSON or a malformed `action` its units stay this tick   moves a unit to a node not in its `legal_targets` that unit stays   answers a draft step late, or illegally that choice gets its default (the rules say which)   sends an `action` without an integer `tick` **forfeit**   crashes or closes stdout **forfeit**   sends a line over 1 MiB **forfeit**   stops reading stdin messages wait for it; its units stay until it answers again

- **Malformed action:** `moves` must be a list with one entry per unit, each an integer or `null` (not `true`, `1.5`, `"3"` or `[3]`). A whole number written as `3.0` counts as `3`, here, in the `tick` and in every draft answer.
- **Why echo the tick:** a bot late once (a JIT, garbage collection or import pause) answers tick 2 during tick 3. The engine sees the old tick, skips that answer and waits for the answer to tick 3, so one late reply never shifts your later moves.
- **Always send the reply's `type`:** a reply whose `type` doesn't match the current request is taken as a late answer to an earlier one and ignored, so a slow `ready` can't knock the draft out of step.
- **A forfeit ends the half.** An Elf that forfeits keeps the gifts it delivered before (none, in the draft); a Goblin that forfeits gives the Elves every gift not destroyed (one being destroyed counts for the Elves), draft forfeits included.
- **Draft choices are checked again:** more than `n_roadblocks` roads, or roadblocks that cut the map in two, are rejected like any illegal choice.
- **stderr** is yours. When your bot forfeits, the site shows your team its last 20 lines, each cut to 300 bytes, in that half's replay; the rest is discarded.

### Determinism

The game is deterministic: the same seed and the same decisions replay the same game. A bot running as its own process plays in the same game loop as the built-in bots, so the same decisions give the same result either way. The decisions are the bot's: one that uses random numbers or the clock, or answers late now and then (its units stay), can play the same seed differently.

### Slow tiles

Every map has them (`n_slow_tiles` in `init`). In draft step 2, right after its loadout, the Elf gets `slow_tiles` and answers with at most `n_slow_tiles` different nodes. `goblin_setup` and `elf_starts` then list the tiles too.

- **The tiles:** a road touching one takes at least `slow_ticks` ticks, for everyone, and every `obs` lists them. A late or illegal answer places none.
- **Road weights:** `init`'s graph keeps every road's own weight, without the tiles: once you know them, a road touching one takes `max(weight, slow_ticks)`. A walking unit's `transit.weight` in `obs` already counts them.
- **Who knows what:** the Elf places them knowing only its loadout, before any start is chosen. The Goblins see them before choosing starts and roadblocks, in a draft step with its 5 s.

## Message reference

Every message a half sends, in order. Built from [messages.schema.json](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/messages.schema.json) (JSON Schema), the same file the engine is tested against; check your bot's replies with any JSON Schema validator, e.g. `{"$ref": "#/$defs/action"}`.

Jump to: [`init`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-init) · [`ready`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-ready) · [`loadout`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-loadout) · [`loadout` reply](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-loadout-reply) · [`slow_tiles`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-slow-tiles) · [`slow_tiles` reply](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-slow-tiles-reply) · [`goblin_setup`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-goblin-setup) · [`goblin_setup` reply](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-goblin-setup-reply) · [`elf_starts`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-elf-starts) · [`elf_starts` reply](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-elf-starts-reply) · [`obs`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-obs) · [`action`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-action) · [`game_over`](https://sns-24c7513f.germanywestcentral.cloudapp.azure.com/docs/protocol#msg-game-over)

### `init`

engine → bot · both sides · once, when the bot starts

The map and the rules of this half. Keep it: later messages don't repeat the graph.

fieldtypemeaning  `static.side`"elf" | "goblin"The side your bot plays in this half. `static.t_max`integerThe half's length in ticks: the night ends after this many. `static.n_nodes`integerHow many nodes the map has, numbered 0 to n_nodes - 1. `static.destroy_ticks`integerTicks a Goblin spends destroying a gift it caught. `static.goblin_max_dwell`integerTicks in a row a Goblin may stand still on a node before it is moved on. `static.n_roadblocks`integerThe most roadblocks the Goblins may place. `static.graph`{node: {node: integer}}Every node's neighbours and the ticks each road takes: {"0": {"1": 1, "2": 3}, ...}. Roads go both ways and are listed under both ends. The keys are strings; everywhere else nodes are integers. The weights are the roads' own, without slow tiles: once you know them, a road touching one takes max(weight, slow_ticks). `static.my_units`list of integerYour units' indices. Every action lists one move per unit, in this order. `static.elf_starts`nullAlways null: the draft chooses the starts, and the first obs shows them. `static.goblin_starts`nullAlways null, like elf_starts. `static.gift_dests`{gift id: node}Elf only: each gift's destination node, by gift id (a string key). Goblins never get it. `static.n_slow_tiles`integerHow many slow tiles the Elf places. On every map of this site (absent only in a game without slow tiles). `static.slow_ticks`integerTicks a road touching a slow tile takes at least. `static.slow_tiles_when`"loadout" | "starts"When the Elf places them: always "loadout" on this site = draft step 2, right after its loadout, so the Goblins see them in goblin_setup. ("starts", never on this site = after its starts, the draft's last step, so the Goblins first see them in the first obs.)

```
{
  "type": "init",
  "static": {
    "side": "elf",
    "t_max": 120,
    "n_nodes": 4,
    "destroy_ticks": 3,
    "goblin_max_dwell": 3,
    "n_roadblocks": 1,
    "graph": {
      "0": {"1": 1, "2": 3},
      "1": {"0": 1, "3": 1},
      "2": {"0": 3, "3": 1},
      "3": {"1": 1, "2": 1}
    },
    "my_units": [0],
    "elf_starts": null,
    "goblin_starts": null,
    "gift_dests": {"0": 3, "1": 2}
  }
}
```

### `ready`

bot → engine · both sides · the answer to init, within handshake_timeout_ms (5 s)

Your bot is ready to play. Do slow set-up work (distances between nodes, say) before sending it.

fieldtypemeaning  `name`string optionalYour bot's name; the first 60 characters are kept.

```
{"type": "ready", "name": "my-bot"}
```

### `loadout`

engine → bot · Elf only · draft step 1

Decide which Elf carries which gifts. The Goblins never see the answer.

fieldtypemeaning  `view.gift_ids`list of gift idEvery gift's id. `view.n_elves`integerHow many Elves you have.

```
{"type": "loadout", "view": {"gift_ids": [0, 1], "n_elves": 1}}
```

### `loadout` reply

bot → engine · Elf only · the answer to loadout

Every gift exactly once across the Elves; an Elf may carry none, as a decoy. Late or illegal: a seeded random split, each Elf's gifts in id order.

fieldtypemeaning  `loadout`loadoutThe gifts each Elf carries, in carry order, by Elf index (a string key): a Goblin that catches the Elf takes the first.

```
{"type": "loadout", "loadout": {"0": [1, 0]}}
```

### `slow_tiles`

engine → bot · Elf only · draft step 2, right after the loadout (with slow_tiles_when "starts", never on this site: after the Elf's starts)

Choose where to put your slow tiles: nobody has a start yet.

fieldtypemeaning  `view.n_slow_tiles`integerThe most tiles you may place. `view.slow_ticks`integerA road touching a slow tile takes at least this many ticks. `view.n_elves`integerHow many Elves you have. `view.n_goblins`integerHow many Goblins play against you. `view.carrying`loadoutThe loadout in force. `view.goblin_starts`list of nodeOnly with slow_tiles_when "starts", never on this site: each Goblin's start. `view.roadblocks`list of roadOnly with slow_tiles_when "starts", never on this site: the closed roads. `view.elf_starts`list of nodeOnly with slow_tiles_when "starts", never on this site: each Elf's start.

```
{
  "type": "slow_tiles",
  "view": {
    "n_slow_tiles": 2,
    "slow_ticks": 8,
    "n_elves": 1,
    "n_goblins": 2,
    "carrying": {"0": [1, 0]}
  }
}
```

### `slow_tiles` reply

bot → engine · Elf only · the answer to slow_tiles

Late or illegal: no slow tiles.

fieldtypemeaning  `tiles`list of nodeAt most n_slow_tiles different nodes.

```
{"type": "slow_tiles", "tiles": [2]}
```

### `goblin_setup`

engine → bot · Goblin only · draft step 3

Place your Goblins and roadblocks. You know how many Elves and gifts there are, not where the gifts go or who carries them.

fieldtypemeaning  `view.n_goblins`integerHow many Goblins you have. `view.n_roadblocks`integerThe most roadblocks you may place. `view.n_elves`integerHow many Elves play against you. `view.n_gifts`integerHow many gifts they carry. `view.default_starts`list of nodeThe starts your Goblins get if your answer is late or illegal. `view.slow_tiles`list of nodeThe Elf's slow tiles (on this site always: it places them with its loadout).

```
{
  "type": "goblin_setup",
  "view": {
    "n_goblins": 2,
    "n_roadblocks": 1,
    "n_elves": 1,
    "n_gifts": 2,
    "default_starts": [3, 2]
  }
}
```

### `goblin_setup` reply

bot → engine · Goblin only · the answer to goblin_setup

Each part is checked on its own: illegal starts get default_starts, illegal roadblocks get none.

fieldtypemeaning  `starts`list of nodeOne start node per Goblin, any nodes; Goblins may share one. `roadblocks`list of road optionalUp to n_roadblocks different roads to close for the Elves. The open roads must still connect the whole map. Leave it out for none.

```
{"type": "goblin_setup", "starts": [3, 3], "roadblocks": [[0, 1]]}
```

### `elf_starts`

engine → bot · Elf only · draft step 4

Place your Elves, seeing where the Goblins start and which roads they closed.

fieldtypemeaning  `view.goblin_starts`list of nodeEach Goblin's start node. `view.roadblocks`list of roadThe roads closed to your Elves. `view.carrying`loadoutThe loadout in force: yours, or the default if yours was late or illegal. `view.n_elves`integerHow many Elves you have. `view.default_starts`list of nodeThe starts your Elves get if your answer is late or illegal. `view.slow_tiles`list of nodeYour slow tiles (on this site always: you place them with your loadout).

```
{
  "type": "elf_starts",
  "view": {
    "goblin_starts": [3, 3],
    "roadblocks": [[0, 1]],
    "carrying": {"0": [1, 0]},
    "n_elves": 1,
    "default_starts": [0]
  }
}
```

### `elf_starts` reply

bot → engine · Elf only · the answer to elf_starts

Late or illegal: default_starts.

fieldtypemeaning  `starts`list of nodeOne start node per Elf: any node except a gift's destination (any gift's). Elves may share one. One that starts on a Goblin is caught on the first tick.

```
{"type": "elf_starts", "starts": [0]}
```

### `obs`

engine → bot · both sides · every tick, until the half ends

What your side sees this tick. Answer with an action within tick_timeout_ms (100 ms).

fieldtypemeaning  `obs.tick`integerThis tick's number: echo it in your action. `obs.score`integerGifts delivered so far. `obs.roadblocks`list of roadRoads closed to the Elves. Goblins walk through them. `obs.elves[]`list of objectEvery Elf. `obs.elves[].idx`integerThe Elf's index. `obs.elves[].node`node or nullWhere it stands; null while it walks a road. `obs.elves[].transit`road position or nullWhere it is on its road; null on a node. `obs.elves[].carry_count`integerElf only: how many gifts it carries. `obs.goblins[]`list of objectEvery Goblin. `obs.goblins[].idx`integerThe Goblin's index. `obs.goblins[].node`node or nullWhere it stands; null while it walks a road. `obs.goblins[].transit`road position or nullWhere it is on its road; null on a node. `obs.goblins[].destroy_timer`integerAbove 0: busy with a caught gift and catching no one. The ticks of destroying left; with transit set (a catch on a road), it first walks to the road's end, then destroys for this many ticks. `obs.goblins[].dwell`integerTicks in a row it has stood still on its node. `obs.gifts[]`list of objectEvery gift. `obs.gifts[].gid`gift idThe gift's id. `obs.gifts[].status`"carried" | "delivered" | "destroying" | "destroyed"carried (still in play), delivered, destroying (a Goblin is at it) or destroyed. `obs.gifts[].dest`nodeElf only: its destination. `obs.gifts[].owner`integerElf only: the Elf it was loaded on. `obs.my[]`list of objectYour own units, in my_units order. `obs.my[].idx`integerThe unit's index. `obs.my[].node`node or nullWhere it stands; null while it walks a road. `obs.my[].transit`road position or nullWhere it is on its road; null on a node. `obs.my[].legal_targets`list of nodeThe nodes it may move to this tick (for Elves, roadblocks already left out). Empty while it walks a road. `obs.carrying`loadoutElf only: each Elf's gifts in carry order, by Elf index (a string key): a Goblin that catches it takes the first. `obs.slow_tiles`list of nodeThe slow tiles (on every map of this site).

```
{
  "type": "obs",
  "obs": {
    "tick": 1,
    "score": 0,
    "roadblocks": [[0, 1]],
    "elves": [
      {
        "idx": 0,
        "node": null,
        "transit": {"frm": 0, "to": 2, "progress": 1, "weight": 3},
        "carry_count": 2
      }
    ],
    "goblins": [
      {"idx": 0, "node": 3, "transit": null, "destroy_timer": 0, "dwell": 1},
      {"idx": 1, "node": 3, "transit": null, "destroy_timer": 0, "dwell": 1}
    ],
    "gifts": [
      {"gid": 0, "status": "carried", "dest": 3, "owner": 0},
      {"gid": 1, "status": "carried", "dest": 2, "owner": 0}
    ],
    "my": [
      {
        "idx": 0,
        "node": null,
        "transit": {"frm": 0, "to": 2, "progress": 1, "weight": 3},
        "legal_targets": []
      }
    ],
    "carrying": {"0": [1, 0]}
  }
}
```

### `action`

bot → engine · both sides · the answer to every obs

Your units' moves for this tick. Late or malformed: all your units stay. Without an integer tick: a forfeit.

fieldtypemeaning  `tick`integerThe tick of the obs you answer. A late answer naming an earlier tick is skipped, so it is never played a tick late. `moves`list of node or nullOne entry per unit, in my_units order: a node from that unit's legal_targets, or null to stay. Any other node also means stay; a unit walking a road ignores its entry.

```
{"type": "action", "tick": 1, "moves": [null]}
```

### `game_over`

engine → bot · both sides · once, when the half ends; then exit

How the half ended.

fieldtypemeaning  `result.score`integerThe Elves' score: gifts delivered, or, if the Goblins forfeited, every gift not destroyed. `result.delivered`integerGifts delivered. `result.destroyed`integerGifts destroyed. `result.ticks`integerTicks played. `result.n_gifts`integerGifts on the map. `result.forfeit`null | "elf" | "goblin"The side that forfeited, or null.

```
{
  "type": "game_over",
  "result": {
    "score": 1,
    "delivered": 1,
    "destroyed": 1,
    "ticks": 9,
    "n_gifts": 2,
    "forfeit": null
  }
}
```

## Shared types

typeismeaning  **node**integerA node number, 0 to n_nodes - 1. **gift id**integerA gift's number. **road**list of nodeA road as its two end nodes, [u, v]. **road position**objectWhere a unit walking a road is.  `frm`nodeThe node it left.  `to`nodeThe node it is walking to.  `progress`integerTicks already walked on this road.  `weight`integerTicks the whole road takes. **loadout**{Elf index: list of gift id}Each Elf's gifts in carry order, by Elf index (a string key): a Goblin that catches the Elf takes the first.
