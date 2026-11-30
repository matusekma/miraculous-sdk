# Python starter bot

Speaks the `protocol/SPEC.md` contract over stdin/stdout.

## Run
```
python bot.py
```
The harness spawns the bot as a subprocess; no build step. Stdlib only.

## Write your bot
Edit `choose_moves(static, obs)` (and the draft's `loadout`, `slow_tiles`, `goblin_setup` and
`elf_starts` branches for your own carry lists, slow tiles, Goblin starts and roadblocks, and Elf
starts). Return one move per unit, in `static["my_units"]` order: a destination node id (must be in
that unit's `legal_targets`) or `None`/`null` to stay. The main loop echoes each `obs`'s `tick` in
its `action`: keep that if you rewrite the loop (an action without it forfeits). Debug with
`print(..., file=sys.stderr)` — never plain `print` (stdout is the protocol channel).

Testing against other bots (any player can be the opponent): see `../README.md`.
