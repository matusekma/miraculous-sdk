# Feature challenger V6 — standalone ABAP port

A dual-side port of `../feature-challenger-v6/` using the same frozen production
configuration and JSONL protocol. **The decision logic is ABAP**, compiled to
JavaScript by abaplint for local execution. No SAP server is required.

This is not a JavaScript wrapper that calls the original bot. `bot.mjs`,
`adapter.mjs`, and `runtime.mjs` provide serialized transport, message dispatch,
and structural conversion only. Production imports never reach the TypeScript
reference; oracle imports exist only in `test/` and `tools/`.

## Run locally

Requires Node.js 24+; Python 3 is needed only for the game verification tools.

```sh
cd experiments/feature-challenger-v6-abap
npm ci
npm run build
node bot.mjs
```

Send the same JSONL messages used by the original bot on stdin. For example:

```sh
printf '%s\n' \
  '{"type":"init","static":{"side":"goblin","graph":{"0":{"1":1},"1":{"0":1}},"n_nodes":2,"my_units":[0],"t_max":200,"destroy_ticks":3,"goblin_max_dwell":3,"n_roadblocks":0}}' \
  '{"type":"game_over","result":{}}' | node bot.mjs
```

The `ready` name intentionally equals the original's so response bytes can be
compared. After installation and building, the bot requires no network access.
The ABAP sources and generated `build/` modules must remain with the runner.

## Reproduce the evidence

```sh
npm test
npm run verify
```

`npm run verify` rebuilds the ABAP, runs the original test suite unchanged, runs
the port's differential tests, regenerates full games with the unchanged player
kit, and replays the captured histories twice. A response, state, recorded-oracle,
source-hash, or repeated-run mismatch fails the command. The report is marked
`RUNNING` first and `FAIL` on failure, so an old `PASS` is not silently retained.

For a quick replay of retained evidence without rerunning the games, import
`compareHistory` from `tools/equivalence.mjs` and pass a history's `records` from
`evidence/engine-histories.json.gz`. This is test tooling, not part of the bot.

### Evidence files

| File | Contents |
|---|---|
| `evidence/verification.json` | Verdict, source/toolchain hashes, exact comparison counts, repeat hashes and limits |
| `evidence/reference-manifest.json` | Frozen hashes of the original entry point and runtime sources |
| `evidence/engine-histories.json.gz` | Original engine-generated inputs and actual subprocess replies |
| `evidence/games.json` | Both full-game replay hashes, scores, configurations, deadlines and measured timings |
| `evidence/original-tests.txt` | Unmodified original suite output |
| `evidence/port-tests.txt` | Port suite output, including negative verifier tests |
| `evidence/semantic-mutation.txt` | A real ABAP comparison inversion is detected; source is restored byte-for-byte |
| `evidence/full-games.txt` | Independent full-game comparison output |
| `evidence/subagent-review.md` | Independent read-only code review; no required fixes identified |

The retained suite contains **14 game pairs / 28 independent full games**, on
Erdos–Renyi, spatial and grid maps, with varying team sizes, snow and roadblocks.
The original histories contain **988 replies and 946 observations**. Verification
compares replies and state on each history twice, with no numerical tolerance.

The tests also completely enumerate these explicitly bounded domains:

- All **27 undirected 3-node graphs**, each edge absent or weighted 1 or 2,
  including disconnected graphs; Dijkstra results, graph metrics and bounded A*.
- **1,362 rectangular assignment matrices**, in the dimensions and cost
  alphabets recorded in `verification.json`.
- **2,401 before/after crossing combinations** on a 4-tick road.

Other tests cover weighted A* penalties and legal first hops, deterministic
loadout and starts, transit and busy hunters, cargo changes, memory, distinct
32-bit threat masks including bit 31, forecast modes, arrival envelopes, privacy,
JSONL byte equality, and protocol lifecycle. Deliberately wrong moves and
state-only corruption must be rejected by the verifier.

The subagent reviewer independently inspected the implementation and verification
tooling and accepted the approved scope with no required fixes. It had no
execution tool; fresh hash checks, tests, and replay probes requested during the
review were run by the parent assistant. The review report discloses this limit.

### What this establishes

It establishes exact equivalence on the retained histories and enumerated
finite domains. It **does not prove equality for every possible input**, certify
an unseen opponent's outcome, or validate every alternate configuration exposed
by the TypeScript classes. Only branches reachable from the frozen production
configuration are ported, including its Elf routing fallback.

The original source manifest is checked before and after verification. Do not
silently refresh it when the original changes: a different original requires a
new port/evidence review. `tools/freeze-reference.mjs` refuses to overwrite the
manifest.

## Important runtime limits

- **Not competition-timing compatible at league sizes.** The 18–43 node game
  pairs use the normal 100 ms / 5 s deadlines. The 400-node probes use explicit
  30 s action / 120 s setup deadlines; measured actions exceed 100 ms and setup
  can exceed 5 s. See `games.json` for actual measurements. Matching decisions
  under relaxed deadlines is not matching competition behavior under timeouts.
- Native SAP execution is not certified. The standalone runtime accepts
  IEEE-754 infinity in ABAP `f` values, supplied by the structural adapter;
  native SAP floating-point exception behavior differs.
- Both transpiler and runtime are pinned to **2.14.37**, with transitive integrity
  hashes in `package-lock.json`. npm's configured minimum release age rejected
  the newer release during setup; no safety setting was disabled.
- ABAP empty-key tables require explicit scalar sorting and duplicate comparison.
  Numeric field symbols in this runtime can pass through formatted strings;
  floating-point arithmetic therefore uses typed indexed values instead.
- Malformed JSON is logged to stderr; observation fallback remains implemented
  in ABAP. Verification rejects stderr, missing replies and timeout fallbacks.
  Invalid/malformed game histories and exact error-stack equality are outside
  the equivalence domain.

## Source map

| Original | ABAP |
|---|---|
| `graph.ts` heap | `src/zcl_heap.clas.abap` |
| `graph.ts` graph, metrics, Dijkstra, landmark A* | `src/zcl_graph.clas.abap` |
| `draft.ts` | `src/zcl_draft.clas.abap` |
| `timed-routing.ts` | `src/zcl_timed.clas.abap` |
| `elf.ts` | `src/zcl_elf.clas.abap` |
| `assignment.ts` | `src/zcl_assignment.clas.abap` |
| `arrival-envelope.ts` | `src/zcl_envelope.clas.abap` |
| `goblin.ts` production policy | `src/zcl_goblin.clas.abap` |
| `strategy.ts` production phases | `src/zcl_strategy.clas.abap` |
| `types.ts`, generated configuration | `src/zcl_types.clas.abap`, `src/zcl_config.clas.abap` |

Sources:
[abaplint transpiler](https://github.com/abaplint/transpiler#readme),
[CLI configuration](https://github.com/abaplint/transpiler/tree/master/packages/cli),
[pinned runtime package](https://www.npmjs.com/package/@abaplint/runtime/v/2.14.37),
and the original bot and player-kit sources identified in the evidence manifests.
