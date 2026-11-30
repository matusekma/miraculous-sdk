# Bot protocol

Your bot is a program that reads **one JSON object per line** on stdin and writes **one JSON object
per line** on stdout, flushing after every line. Every message has a `type`. Use stderr for your own
logs: anything else on stdout breaks the stream. The starter kits already do all of this.

Every message and every field is described in `protocol/messages.schema.json` (JSON Schema), with an
example of each. The docs page shows it as the message reference, and any JSON Schema validator can
check your bot's replies against it.

## A half, message by message

A new process of your bot plays each half, as one side: `init` says which.

| when | the engine sends | your bot answers |
|---|---|---|
| start | `init`: the map and the rules | `ready`, within 5 s |
| draft step 1, Elf | `loadout` | `loadout`: who carries which gifts |
| draft step 2, Elf | `slow_tiles` | `slow_tiles`: where its slow tiles go |
| draft step 3, Goblin | `goblin_setup` | `goblin_setup`: starts and roadblocks |
| draft step 4, Elf | `elf_starts`: the Goblins' choices | `elf_starts`: the Elves' starts |
| every tick | `obs`: what your side sees | `action`: one move per unit, within 100 ms |
| end | `game_over`: how the half ended | nothing: exit (still running a moment later, it is stopped) |

- **Start:** `init` carries the whole graph once; later messages don't repeat it, so keep it. Do
  slow set-up work (distances between nodes, say) before you answer `ready`: the first tick has only
  100 ms like every other.
- **The draft:** each step has 5 s (`handshake_timeout_ms`). A step sees the other side's earlier
  choices, except the loadout, which the Goblins never see. The rules say what's legal.
- **Ticks:** answer every `obs` with an `action` that echoes its `tick` and lists one move per unit
  in `my_units` order: a node from that unit's `legal_targets`, or `null` to stay.
- **Secrets:** only the Elf gets the gift destinations (`gift_dests`, and `dest` in its gifts) and
  the loadout (`carrying`, `owner`, `carry_count`). The Goblins never do.

## Timeouts and faults

The game never waits on a broken bot.

| what your bot does | what happens |
|---|---|
| answers an `obs` late (after 100 ms) | its units stay this tick; the late answer is skipped |
| sends malformed JSON or a malformed `action` | its units stay this tick |
| moves a unit to a node not in its `legal_targets` | that unit stays |
| answers a draft step late, or illegally | that choice gets its default (the rules say which) |
| sends an `action` without an integer `tick` | **forfeit** |
| crashes or closes stdout | **forfeit** |
| sends a line over 1 MiB | **forfeit** |
| stops reading stdin | messages wait for it; its units stay until it answers again |

- **Malformed action:** `moves` must be a list with one entry per unit, each an integer or `null`
  (not `true`, `1.5`, `"3"` or `[3]`). A whole number written as `3.0` counts as `3`, here, in the
  `tick` and in every draft answer.
- **Why echo the tick:** a bot late once (a JIT, garbage collection or import pause) answers tick 2
  during tick 3. The engine sees the old tick, skips that answer and waits for the answer to tick 3,
  so one late reply never shifts your later moves.
- **Always send the reply's `type`:** a reply whose `type` doesn't match the current request is
  taken as a late answer to an earlier one and ignored, so a slow `ready` can't knock the draft out
  of step.
- **A forfeit ends the half.** An Elf that forfeits keeps the gifts it delivered before (none, in
  the draft); a Goblin that forfeits gives the Elves every gift not destroyed (one being destroyed
  counts for the Elves), draft forfeits included.
- **Draft choices are checked again:** more than `n_roadblocks` roads, or roadblocks that cut the
  map in two, are rejected like any illegal choice.
- **stderr** is yours. When your bot forfeits, the site shows your team its last 20 lines, each cut
  to 300 bytes, in that half's replay; the rest is discarded.

## Determinism

The game is deterministic: the same seed and the same decisions replay the same game. A bot running
as its own process plays in the same game loop as the built-in bots, so the same decisions give the
same result either way. The decisions are the bot's: one that uses random numbers or the clock, or
answers late now and then (its units stay), can play the same seed differently.

## Slow tiles

Every map has them (`n_slow_tiles` in `init`). In draft step 2, right after its loadout, the Elf
gets `slow_tiles` and answers with at most `n_slow_tiles` different nodes. `goblin_setup` and
`elf_starts` then list the tiles too.

- **The tiles:** a road touching one takes at least `slow_ticks` ticks, for everyone, and every
  `obs` lists them. A late or illegal answer places none.
- **Road weights:** `init`'s graph keeps every road's own weight, without the tiles: once you know
  them, a road touching one takes `max(weight, slow_ticks)`. A walking unit's `transit.weight` in
  `obs` already counts them.
- **Who knows what:** the Elf places them knowing only its loadout, before any start is chosen. The
  Goblins see them before choosing starts and roadblocks, in a draft step with its 5 s.
