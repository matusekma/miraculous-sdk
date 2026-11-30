# Sleigh & Seek: player kit

Everything you need to develop a bot on your own machine: the game itself, a random bot to play
against, starter bots in five languages, a command-line runner, and an offline
replay viewer. It plays by the site's rules, maps and time limits, so what you see here is
what your bot does there. It plays new random maps every run, so your bot gets good at any map rather
than a few. Needs Python 3.10 or newer (`python3` on some systems) and nothing else (no packages to
install); for JavaScript bots node, and for TypeScript node 23.6 or newer (it runs `.ts` files
directly, as the site does). Linux, macOS and Windows.

## Play

    python play.py starter-kits/python/bot.py random

plays a **game** on each of 12 random maps: each map played on both sides (two halves, the sides
swapped), and whoever delivers more as Elf wins the game, exactly as the site plays. Every map is
drawn at random from its seed, as on the site: an open grid, a grid with walls or a map of roads of
different lengths, with 1 to 4 Elves, 400 to 1500 nodes, and Goblins, gifts, snow, slow tiles and the rest
to match (`--rules` says how). The 12 maps are one of each kind and number of Elves, and a tournament
game's seed (on the site's Games page) replays that map here. The maps are new every run; the first line says which they were, so
`--seeds` replays the same ones.

    python play.py my_bot.py random --log logs           # also keep every game's full log
    python play.py --elf my_bot.py --goblin random       # one side only: your Elf vs their Goblin
    python play.py my_bot.py random --seeds random:200   # more maps (or fixed ones: --seeds 1-200)
    python play.py my_bot.py my_bot.py --map walls --elves 4   # against itself: grids with walls, 4 elves
    python play.py --rules                               # how every map is drawn

**Players:** `random` (a built-in bot moving at random), a bot file (`.py` runs
with this Python, `.js`/`.ts` with node), or `bot:<command>` for anything else, e.g.
`"bot:java -cp starter-kits/java/out Bot"` or `"bot:./my_bot"` for a compiled C++ bot.

Your bot runs as a normal process here: a bot file in its own folder (on the site, the archive's
root), a `bot:<command>` in the folder you run `play.py` from. Whatever it prints to **stderr** shows in
your terminal (stdout carries the protocol: never print anything else there). The time limits are
the site's (100 ms a move, 5 s to start), so a bot that is too slow here is too slow there: on the
1500-tile maps, work out what you can (distances, say) while starting, not on your first move. So
are its rules: every `action` must echo its `obs`'s `tick` (see `protocol/SPEC.md`).

## Watch a game

Open `viewer.html` in your browser and pick a log from the `--log` folder (or drop it on the page).
Step through it tick by tick (← →, space to play) and see the moves both bots sent. Logs downloaded
from the site's Games page open the same way.

## What is where

| | |
|---|---|
| `starter-kits/` | starting code per language (Python, TypeScript, C++, Java, C#) and how to build each |
| `protocol/SPEC.md` | the bot protocol: the messages your bot reads and writes |
| `protocol/messages.schema.json` | every message and field as JSON Schema, with examples: check your bot's replies with any validator |
| `protocol/RULES.md` | the rules |
| `play.py` | the runner above |
| `viewer.html` | the replay viewer |
| `game/`, `protocol/` | the game engine and the protocol, the same code the site runs |
| `harness/maps.py` | the maps: how the site draws each one |

## On the site

Log in with your account (from the organizers: one per player, on your team), upload your bot's
folder as a zip with the entry file at its root, and it plays the built-in bots on the leaderboard.
There it runs in a sandbox: no network, 1 CPU, 512 MB, and only the packages the organizers approved
(declare what you use; an unapproved one is refused, and that asks the organizers for it). Up to 10 uploads an hour; the site keeps your latest 5 versions.
