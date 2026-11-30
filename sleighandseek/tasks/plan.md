# Plan: Aurora tournament bot

Source specifications: docs/rules.md, docs/protocol.md, docs/sandbox-and-languages.md. User requested autonomous implementation and evaluation.

Create experiments/aurora only; preserve other experiments, engine, and existing uncommitted files. Initially evaluate Opus v2 mechanics, then select the strongest measured foundation with attribution. Test bounded multi-delivery planning and territorial control independently; reject changes without evidence. No opponent identity, seed-specific branches, private Goblin data, runtime dependencies, or uploads.

Development seeds: 0–23. Final frozen validation: 120–143 (not used for tuning). Compare every runnable experiments/*/bot.ts on all 12 map/team combinations; use role-swapped official engine with audit. Report per-opponent points and equal-map normalized margins, failed seeds, and any timing faults, not a universal-win claim.

Outcome: soft territory was rejected. The final foundation is feature-challenger-v6 with bounded delivery lookahead and adaptive, repeatedly recomputed roadblock traffic. All 13 opponents lost their held-out aggregate: 293 wins, 2 draws, 17 losses across 312 games. All final audits passed; v6 and Kit Fox v2 full repeats matched. See experiments/aurora/README.md and results/report.json. No runtime tuning after source freeze. The user subsequently authorized committing and pushing this completed work.

Order: establish runnable baseline and tests; implement/test one algorithm at a time; benchmark ablations; freeze source; full-field and held-out evaluation; package, review, document. Deterministic work caps and 100 ms tick / 5 s draft constraints. No site upload or champion promotion.
