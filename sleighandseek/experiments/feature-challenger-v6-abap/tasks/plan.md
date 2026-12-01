# Implementation plan

Source: ../SPEC.md (approved).

Use typed ABAP tables/classes; 0-based game identifiers are translated only at
table access. All decision arithmetic uses `f` (IEEE-754 in the pinned runtime).
The JS adapter performs structural conversion only. Kernel escapes are forbidden
at build time. Freeze the reference and compare exact outputs and normalized
state. Keep the original and unrelated working-tree changes untouched.

Dependency order: runtime/types → heap/graph → drafts → timed routing/Elf →
assignment/Goblin → JSONL integration → reproducible evidence.

Risks: floating point/evaluation order, stable ties, optional/null values, mutable
state and transcript histories. Mitigate with per-function differential tests,
exact state snapshots, small exhaustive domains and retained counterexamples.

Task list and verification checkpoints: todo.md.
