# Kit Fox: reviewed implementation plan

## Scope and acceptance

Standalone Node 24 TypeScript dual-side bot under `experiments/kit-fox/`, no runtime dependencies. Preserve all existing experiments and the official engine. Deliver an upload archive, reproducible side-swapped benchmarks, rule/algorithm tests and an honest results report. No commit, promotion or upload implied.

## Review of the supplied eight documents

The protocol, dual weighted graphs, pre-draft APSP, carry-order armor, connected interdiction, coverage starts and coordinated pursuit are sound foundations. Algorithm labels alone do not establish competitive strength. In particular:

1. **Collision time convention:** use step offsets starting at 0. An active stationary Goblin occupies its current node now, even at its dwell limit. Its first possible catch at another node is `distance - 1`; a busy Goblin resumes at offset `destroy_timer`, or `remaining + destroy_timer` after an edge catch. Earliest arrival is a lower bound, not continuous occupancy or a guaranteed future catch. It can be used conservatively, not as a proof that every move is lethal.
2. **One-step predictions:** an active Goblin on a unit-edge neighbor can catch the departure node regardless of the Elf action. Opposite transit guarantees a future road catch, not necessarily a catch in this step. Multi-catch and catches-before-delivery require finite cargo-aware penalties.
3. **Risk Dijkstra:** keeping one label `(cost,time)` with time-dependent risk is not exact Dijkstra; a more expensive early label can dominate downstream. Use fixed snapshot nonnegative penalties based on geometric arrival estimates (exact shortest cost under that surrogate), not claim time-expanded optimality.
4. **MST protection:** one traced MST is not two-edge-connected. Slow tiles are symmetric and revealed before adversarial starts/blocks. Default to no optional tiles; test any proposed placement as an ablation rather than assuming benefit or privacy.
5. **Graph bounds:** spatial symmetrization does not imply maximum degree 12. Allocate from actual edges. Use Uint16 distances only with a validated path-length bound, and Infinity for disconnected searches. Recompute bridges after every removal. A capped detour search alone cannot prove connectivity.
6. **Draft:** insertion-route cost directly balances approximate travel, avoiding expensive repeated PAM/MST swaps. Optimize open routes and sacrifice isolated gifts, not blindly reverse a route whose orientation the chosen spawn may invalidate. Evaluate starts using a short delivery sequence, not a sum of mutually incompatible independent safe yields.
7. **Empty proof:** require consecutive observations and a collision with a Goblin active before and after the step. Busy Goblins are not evidence. A new capture can pin the hunter at another node; only unchanged-active hunters are used. Proof is permanent because cargo is never replenished.
8. **Beliefs:** finite-temperature goal recognition must mix in a prior on every departure; deliveries, evasive changes and stolen targets invalidate a static-goal posterior. Delivery attribution is only certain when the number of eligible Elf arrivals equals score delta. Do not infer empty cargo from inactivity alone.
9. **Runtime:** deterministic iteration caps first; wall clocks only emergency fallbacks. Draft-fallback graph changes must not trigger full APSP in a 100 ms action. Use lazy SSSP caches after invalidation instead. Actual runner counters, not replay stays, measure timeouts.
10. **Evaluation:** use side-swapped games, equal-map normalized margin, fixed development seeds, held-out maps, multiple opponents and source snapshots. Record local Node 24 latency; do not claim sandbox timing equivalence.

## Tasks

- [x] Graph/protocol slice: Dial APSP, bridges, legal fallbacks, independent shortest-path tests.
- [x] Draft/Elf slice: balanced route partition, armor order, starts, finite-risk all-goal delivery. Legality and tactical tests.
- [x] Goblin slice: public-only belief tracker, sound empty proof and priority catches. Driver/cutters were implemented and rejected by benchmarking; bounded forecasts/Hungarian interception replaced them. Engine-based collision tests pass.
- [x] Benchmark/tune: three development variants; final v4 repeat, 24 held-out maps and two cross-opponents. See README for complete results and the rejected variant.
- [x] Verify/package: 17 tests, 1,458 official-engine collision cases, strict typecheck, Node 24 stress, 48 repeated action streams, source hashes, both extracted-archive sides, results and limitations.

## Final review / handoff

Only `experiments/kit-fox/` was added. Source is uncommitted; pre-existing dirty files were preserved. The deployable artifact is `kit-fox-upload.zip`, not the entire evidence directory. Full commands and results are in README and `results/`. No remaining implementation task is required to run this candidate locally. Production sandbox timing and actual tournament performance remain unverified.

Correctness review found an exact-road-meeting floating-point miss through the official-engine oracle; integer cross-products fixed it and all final suites were repeated with unchanged scores. An isolated busy-timer mutation failed the tactical test as expected. Packaging initially hit macOS `/var` symlink normalization, fixed by resolving the extraction root before containment checks. No external dependencies were added.

## Provenance

Reuse well-tested local building blocks where useful: CSR/Dial design informed by `opus5.5-v1` (new implementation here), insertion routes, pursuit forecasting/assignment and finite-risk delivery principles from `feature-challenger-v4`, and its runner audit wrapper. All reused runtime source is copied inside this experiment; no imports reach another experiment. New logic and deviations are documented in README.
