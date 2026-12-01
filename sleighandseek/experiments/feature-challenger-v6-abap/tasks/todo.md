# Tasks

- [x] Runtime foundation: pinned build, typed bridge and source freeze. Verify: build and runtime semantic probes.
- [x] Heap/graph: preserve ordering, metrics, distances and A*. Verify: bounded exhaustive weighted graphs and ties. Depends: foundation.
- [x] Drafts: preserve loadout, blocks and starts. Verify: identical decisions on generated maps. Depends: graph.
- [x] Timed routing/Elf: preserve masks, fallback and memory. Verify: routing differential and stateful observations. Depends: drafts.
- [x] Assignment/Goblin: preserve tracking, forecasting and territory. Verify: exhaustive assignments and stateful observations. Depends: graph.
- [x] Protocol: both sides, lifecycle and legal move filter. Verify: subprocess JSONL comparison. Depends: controllers.
- [x] Evidence: transcripts, full games, mutant verifier, source hashes and docs. Verify: npm test; npm run verify; original npm test. Depends: protocol.
- [x] Independent subagent review: audited semantic fidelity and evidence claims; no required findings. Report: ../evidence/subagent-review.md. Depends: evidence.
