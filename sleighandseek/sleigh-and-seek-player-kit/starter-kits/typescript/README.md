# TypeScript starter bot

Speaks the `protocol/SPEC.md` contract over stdin/stdout. It plays a simple legal move, each unit
stepping to the first node it may move to, and the draft's defaults: the rest is yours.

## Run
Node **>= 23.6** runs TypeScript directly (native type stripping; the site runs Node 24):
```
node bot.ts
```
Older Node (>= 22.6): `node --experimental-strip-types bot.ts`. Or use `npx tsx bot.ts`.

The harness spawns the bot as `["node", "bot.ts"]`; it never needs a build step. No dependencies —
`bot.ts` uses only `node:readline` and erasable-only TS (type annotations + interfaces).

## Write your bot
Edit `chooseMoves(stat, obs)` (and the draft's `loadout`, `slow_tiles`, `goblin_setup` and
`elf_starts` replies, for your own carry lists, slow tiles, Goblin starts and roadblocks, and Elf
starts). One move per unit, in `static.my_units` order: a destination node id (must be in that
unit's `legal_targets`) or `null` to stay. The main loop echoes each `obs`'s `tick` in its `action`:
keep that if you rewrite the loop (an action without it forfeits). Debug with `console.error` —
never `console.log` (stdout is the protocol channel).

Testing against other bots (any player can be the opponent): see `../README.md`.
