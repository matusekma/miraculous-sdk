# TypeScript Sleigh & Seek bot

The production bot is generated from the restricted feature files in `features/`. It runs directly on Node 24 with no runtime package dependency.

## Develop

`npm ci` installs the locked toolchain.

`npm run generate` writes `src/generated/strategy.ts`.

`npm run generate -- --check` rejects stale generated code.

`npm run validate` type-checks the bot.

`npm test` runs compiler and strategy tests.

`npm run package -- --out dist/candidate` creates the exact runnable candidate package.

## Behavior language

Edit `features/elf.feature` and `features/goblin.feature`. The compiler accepts only declared sides, phases, predicates and actions, requires a fallback for every side/phase group, and emits deterministic TypeScript. The production bot never reads feature files at runtime.

## Evaluate

From `sleighandseek/`:

`python3 evaluation/run.py --candidate typescript/dist/candidate/bot.ts --benchmark evaluation/benchmarks/v1.json --suite smoke --out .runs/smoke`

Qualification uses `--suite qualify --repeat 2`. It evaluates both the frozen starter baseline and the highest artifact pointer. Only a fault-free, repeatable qualification report is eligible for champion promotion.

## Champion registry

The frozen starter is `../baselines/ts-starter-v1/`. Every accepted champion is copied into a new content-addressed `../champions/artifacts/<sha256>/` directory and remains available as a future opponent. Bootstrap the baseline score once from a qualifying baseline report, then promote only a strictly higher fixed-baseline score with the explicit `--yes` command.
