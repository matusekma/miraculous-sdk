# Sleigh & Seek evaluation

Run deterministic side-swapped player-kit evaluations against the fixed starter baseline and the highest artifact pointer.

`python3 run.py --candidate ../typescript/bot.ts --benchmark benchmarks/v1.json --suite smoke --out ../.runs/smoke`

Qualification requires `--suite qualify --repeat 2`; only a fault-free repeatable report is record eligible.
