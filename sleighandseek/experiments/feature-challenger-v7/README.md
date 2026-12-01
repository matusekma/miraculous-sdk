# Feature challenger V7

A deterministic dual-side Sleigh & Seek bot for Node 24. The root entry point is `bot.ts`; runtime imports only files below `src/` and reads generated static configuration rather than feature text.

## Development

    node tools/generate.ts
    npm test
    npm run typecheck -- --typeRoots /Users/I525746/development/work/miraculous-sdk/elfos/node_modules/@types
    PYTHONDONTWRITEBYTECODE=1 python3 ../../sleigh-and-seek-player-kit/play.py bot.ts random --seeds 0-1

The strict compiler translates the policies in `features/` to `src/generated/feature-config.ts`. Elf movement provides bounded all-goal A* with an admissible base-distance heuristic and additive nonnegative public-Goblin danger costs; the generated accepted config selects the non-regressing catch-budget policy. Empty-cargo decoys are bounded below total Elf capacity and selected from generic team, topology, cargo, pressure and clock signals. Goblin decisions use only public observations.

Run `python3 tools/package.py` to create `candidate-upload.zip`. No site upload is performed.
