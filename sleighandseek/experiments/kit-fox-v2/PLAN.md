# Kit Fox v2 — measured tactical improvements

## Scope

Implement and ablate the four recommended improvements in order: (1) reserve immediate Goblin catches before global assignment, (2) bounded, engine-faithful Elf contact search including waiting and cargo loss, (3) time-bounded interception forecasts, (4) bottleneck/pocket awareness on the actual Elf graph. Existing `kit-fox` remains immutable. No unrelated files, engine changes, commits or uploads. Longer delivery-sequence search and learned opponent adaptation are deferred until these four are measured.

## Acceptance and experiment protocol

- Tests precede behavioral changes. Compare the local simulator against official-engine transitions including busy timers, node pinning, swaps, roads and cargo order.
- Use Node 24, existing 100 ms / 5 s deadlines, both roles and audited protocol counters.
- Development: seeds 0–23 against original Kit Fox and feature-challenger-v4. Previously inspected seeds 24–35 may be used diagnostically but are NOT held out.
- Freeze strategy before opening fresh seeds **72–95**. Evaluate against Kit Fox, v4 and a stronger available contender. Do not tune on these results.
- Each variant has runtime snapshot/hashes, opponent hashes, transcript, replay and audit. Reject regressions rather than enabling every idea by assumption.
- Final deliverable: standalone runtime ZIP, tests, typecheck, timing stress, repeated identical action streams, summary and explicit limitations.

## Tasks

- [x] Copy and verify immutable baseline; adapt benchmark identity handling. Control: 12 draws, identical deliveries.
- [x] Catch reservations implemented, regression-tested, benchmarked and enabled.
- [x] Tactical search implemented with a local kernel matched against 1,200 official-engine states. Broad and limited endgame trials did not justify enabling it; retained behind a disabled parameter.
- [x] Time forecasts implemented and tested; clean development comparisons regressed, so disabled.
- [x] One-exit pockets implemented and tested. Elf entry-risk awareness enabled; opponent-dependent Goblin gate guarding disabled.
- [x] Six development configurations compared against original Kit Fox and v4, with snapshots and fault auditing. See README for rejected variants and timing-contaminated trials.
- [x] Frozen-source fresh maps 72–95 evaluated. Strictly clean final results: v4 19/0/5 +163, v5 18/0/6 +142. Original-Kit-Fox comparison repeats 13/2/9, margin 0 with 96 identical action streams, but measured scheduling overruns prevent timing qualification.
- [x] 30 Node tests, 2 benchmark tests, typecheck, stress, mutation check, archive extraction and documentation completed.
- [ ] Before promotion: obtain strictly timing-qualified repeated comparisons against original Kit Fox on a quiet host / tournament sandbox. Host load reached ~48; both players missed deadlines in another repeat. No claim of a material strength improvement over original Kit Fox is justified yet.

## Handoff

Only `experiments/kit-fox-v2/` was written. Original Kit Fox hashes match the initial control; unrelated dirty/staged work was not touched. The output is `kit-fox-v2-upload.zip`; nothing was uploaded or promoted. `README.md` describes commands and full results. `results/verification.json` separates qualified, repeatability-only, faulted and interrupted evidence. The final runtime defaults are reservations + Elf pockets, with all rejected experimental options off.

The benchmark verifier was strengthened after finding a runner-accepted reply measured above 100 ms under scheduler stalls. Qualification now rejects measured overruns even without a runner timeout. An interrupted development suite and every failed timing attempt remain archived; no relaxed deadlines or score-based filtering was used.

## Risks

A local simulator is exact only for represented units and supplied actions, not for opponent intent. Unknown seeded Goblin order can affect future positions; test multiple orders or declare the approximation. Earliest-arrival fields do not imply continuous occupancy. A catcher may find an empty Elf, so reserving it is a current-action commitment, not a proven future stun. Topological traps must use the Elf graph; hunters can cross roadblocks. Hard waits can stall delivery; limit them and evaluate against moving. Emergency clock fallbacks can affect determinism and must not be the normal work bound.
