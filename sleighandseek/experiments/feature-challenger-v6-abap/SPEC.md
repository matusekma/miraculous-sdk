# Spec: Standalone ABAP port of feature-challenger-v6 — V1

Status: implemented, verified, and independently reviewed with no required fixes. The user
accepted reproducible differential and bounded-exhaustive evidence; unrestricted
formal proof is not required.

## Objective

Port the existing deterministic, dual-side bot in
`../feature-challenger-v6/` to executable ABAP, preserving the behavior of the
checked-in generated configuration. Run locally without an SAP application
server using the abaplint transpiler and its Node.js runtime.

The bot, not just a wrapper around the original TypeScript, must be implemented
in ABAP. The original bot and all existing user changes remain untouched.

## Approved assumptions

- "The original version" means the current `feature-challenger-v6/bot.ts`,
  `src/` runtime, and `src/generated/feature-config.ts`, frozen and identified by
  a SHA-256 source manifest before implementation.
- Both Elf and Goblin behavior are in scope, including draft phases and
  stateful per-tick decisions.
- Equivalence means identical protocol responses and equivalent decision state
  for the same valid message history, not identical performance or machine code.
- Local execution via transpilation is acceptable. This does not promise that
  the program also runs unchanged on a native SAP system.
- Reproducible differential evidence is an acceptable deliverable unless the
  user instead requires a formal, all-input equivalence proof (see below).

## Runtime contract

Keep the existing JSONL input/output protocol:

- `init` → `ready`, preserving the original name for exact response comparison.
- `loadout` → identical Elf cargo assignments and gift ordering.
- `slow_tiles` → identical tile selection.
- `goblin_setup` → identical starts and ordered roadblocks.
- `elf_starts` → identical ordered starts.
- `obs` → identical tick and ordered moves, including `null` choices.
- `game_over` → stop processing without a reply.

Preserve `obs.my` ordering, transit handling, dwell limits, optional-field
defaults, deterministic search limits, and decision-affecting memory.
The Goblin must not access private Elf cargo or destination information.

The primary equivalence domain is valid engine-generated protocol histories.
Malformed JSON and invalid game states are not part of the universal equivalence
claim; test transport error handling separately and document differences.

## Implementation boundaries

All graph construction, heap ordering, shortest paths, graph metrics, loadout
insertion and improvement, draft selection, timed routing, loss detection,
Elf memory and modes, crossing evidence, Goblin tracking, assignment, arrival
envelopes, and territory decisions belong in ABAP.

JavaScript is allowed only for the transpiler/runtime integration, JSONL
transport, structural data conversion, and test infrastructure. Production code
must not import, invoke, embed, or spawn the original TypeScript strategy.
No implementation of the strategy may be hidden in kernel/JavaScript escapes.

Match evaluation order, numeric precision, infinity handling, tie-breaking,
32-bit threat-mask behavior, array ordering, and mutations rather than replacing
algorithms with supposedly equivalent heuristics. Preserve original limitations
and bugs where they affect valid-input decisions. If the selected runtime cannot
represent a required semantic faithfully, report the blocker instead of silently
substituting behavior.

Feature-file compiler tooling, alternate configurations not reachable from the
frozen production entry point, remote deployment, and competition upload are
out of scope.

## Stack and project structure

- ABAP source under `src/`, split by the original algorithm boundaries.
- Locally pinned `@abaplint/transpiler-cli` and `@abaplint/runtime` dependencies;
  exact compatible versions and a lockfile selected during approved setup.
- Node.js transport entry point `bot.mjs`.
- Node's built-in test runner under `test/`.
- Verification tools under `tools/`; reproducible reports under `evidence/`.
- Ignore installed dependencies and generated build output.

ABAP code uses explicit typed structures and tables, descriptive method names,
and comments linking implementation sections to original source functions.
For example: `" Port of graph.ts: Heap.less; preserve priority/cost/node ties.`

Planned commands, to be supplied by the implementation:

```sh
cd experiments/feature-challenger-v6-abap
npm ci
npm run build
npm test
npm run verify
node bot.mjs
```

## Testing strategy and acceptance criteria

1. Freeze/hash both implementations and pinned toolchain; preserve inputs,
   outputs, commands, and an auditable machine-readable report.
2. Write failing differential tests before each algorithm is ported. Compare
   graph/search results and decision state, not just final match scores.
3. Exercise protocol phases for both sides, reordered unit arrays, empty cargo,
   snow and roadblocks, transit/crossings, busy hunters, dwell limits, memory
   persistence, ties, mode boundaries, masks, and routing fallback paths.
4. Exhaustively enumerate a clearly stated finite small-instance domain for
   selected pure algorithms. Report exact bounds and case counts; do not call
   these exhaustive tests over the unrestricted bot domain.
5. Replay captured engine-generated protocol histories and run seeded full games with
   the original and port receiving identical observations. Compare every reply;
   any mismatch fails verification and retains the first counterexample.
6. Test the verifier with an intentionally altered output/decision so a
   vacuous or ineffective comparison cannot pass unnoticed.
7. Run the original test suite unchanged and the port's complete suite.
8. Check the production import graph and source to establish that decisions
   execute in ABAP and no original-strategy dependency is reachable at runtime.
9. Report runtime timings separately; exact decisions do not establish that the
   port meets the competition's 100 ms per-tick deadline.

No test may be weakened, mismatch ignored, or failure caught and replaced with
an original-bot answer to obtain a passing report.

## What the evidence can and cannot prove

Matching a hashed transcript establishes equivalence on that exact history.
Complete enumeration establishes equivalence only within its explicit finite
domain. Random testing and full games add evidence but do not prove equality
for every possible valid history.

A genuinely all-input proof would require a formal input domain, an equivalence
relation over persistent state, initial-state and transition proofs for every
reachable branch, and a justified model of both TypeScript and the ABAP
transpiler/runtime's numeric and execution semantics. This is a separate,
substantially larger scope; it cannot honestly be replaced by a passing test
count or a claim that a line-by-line port is automatically identical.

## Boundaries

- Always: preserve the original, fail on mismatches, retain counterexamples,
  pin dependencies, cite runtime assumptions, and label evidence limits.
- Ask first: changes to bot policy/configuration, added deployment tooling,
  or expansion to a full formal equivalence proof.
- Never: claim tests prove unrestricted equivalence, call the original in
  production, change engine rules, discard failing cases, upload, or commit
  unrelated user work.

## Acceptance decision and measured limits

The user approved reproducible differential and bounded-exhaustive evidence and
requested a final subagent review. `evidence/verification.json` records a passing
run: 24 port tests, 88 unchanged original tests, 14 independent full-game pairs,
and 988 responses plus persistent state compared on two replay passes.

The 400-node probes require relaxed deadlines: actions exceed 100 ms and setup
can exceed 5 s. This is a standalone port, not a timing-compatible competition
submission. Native SAP execution and all-input formal proof are not certified.

## Sources

- Original runtime: `../feature-challenger-v6/bot.ts` and `src/`.
- Original tests: `../feature-challenger-v6/test/`.
- Protocol: `../../sleigh-and-seek-player-kit/protocol/SPEC.md` and
  `messages.schema.json`.
- Transpiler documentation: https://github.com/abaplint/transpiler#readme
  (JavaScript ES modules; Open ABAP compatibility limitations).
