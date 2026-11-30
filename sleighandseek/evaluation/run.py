from __future__ import annotations

import argparse
import dataclasses
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
KIT = ROOT.parent / "sleigh-and-seek-player-kit"
sys.path.insert(0, str(KIT))

from game.graph_gen import generate_scenario
from harness.maps import league_config
from protocol.game_loop import play_game
from protocol.runner import SubprocessBotPolicy
from score import paired_score


class ObservedPolicy(SubprocessBotPolicy):
    STDERR_TAIL = 20

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.faults: list[str] = []

    def _noop(self, reason):
        self.faults.append(reason)
        return super()._noop(reason)


def fingerprint(scenario) -> str:
    return hashlib.sha256(repr(scenario).encode()).hexdigest()


def policy(path: Path, side: str, config) -> ObservedPolicy:
    return ObservedPolicy(["node", str(path.resolve())], side, config, cwd=str(path.resolve().parent))


def half(candidate: Path, opponent: Path, seed: int, candidate_side: str) -> tuple[dict, list[str], str]:
    config = dataclasses.replace(league_config(seed), seed=seed)
    scenario = generate_scenario(config)
    scenario_id = fingerprint(scenario)
    candidate_policy = policy(candidate, candidate_side, config)
    opponent_side = "goblin" if candidate_side == "elf" else "elf"
    opponent_policy = policy(opponent, opponent_side, config)
    elf, goblin = (candidate_policy, opponent_policy) if candidate_side == "elf" else (opponent_policy, candidate_policy)
    result, replay = play_game(config, elf, goblin, scenario=scenario, seed=seed, record=True)
    transcript = hashlib.sha256(json.dumps(replay, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    return result, candidate_policy.faults, scenario_id, transcript


def resolve_entry(base: Path, entry: str) -> Path:
    path = (base / entry).resolve()
    if not path.is_file():
        raise FileNotFoundError(path)
    return path


def evaluate(candidate: Path, opponent: Path, seeds: list[int]) -> tuple[list[dict], list[str]]:
    rows: list[dict] = []
    faults: list[str] = []
    for seed in seeds:
        candidate_elf, elf_faults, elf_fingerprint, elf_transcript = half(candidate, opponent, seed, "elf")
        opponent_elf, goblin_faults, goblin_fingerprint, goblin_transcript = half(candidate, opponent, seed, "goblin")
        if elf_fingerprint != goblin_fingerprint:
            raise RuntimeError("scenario changed between sides for seed " + str(seed))
        faults.extend(elf_faults)
        faults.extend(goblin_faults)
        rows.append({"seed": seed, "scenario": elf_fingerprint, "candidate_elf": candidate_elf, "opponent_elf": opponent_elf, "transcripts": {"candidate_elf": elf_transcript, "candidate_goblin": goblin_transcript}})
    return rows, faults


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--candidate", required=True)
    parser.add_argument("--benchmark", required=True)
    parser.add_argument("--suite", choices=("smoke", "qualify"), required=True)
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    benchmark_path = Path(args.benchmark).resolve()
    benchmark = json.loads(benchmark_path.read_text())
    seeds = json.loads((benchmark_path.parent / benchmark["suites"][args.suite]).read_text())["seeds"]
    candidate = Path(args.candidate).resolve()
    baseline = resolve_entry(benchmark_path.parent, benchmark["baseline"])
    pointer_path = (benchmark_path.parent / benchmark["highestPointer"]).resolve()
    pointer = json.loads(pointer_path.read_text())
    highest = resolve_entry(pointer_path.parent, pointer["entry"])
    opponents = {"baseline": baseline, "highest-at-start": highest}
    reports: dict[str, list[dict]] = {name: [] for name in opponents}
    faults: dict[str, list[str]] = {name: [] for name in opponents}
    for _ in range(args.repeat):
        for name, opponent in opponents.items():
            rows, observed = evaluate(candidate, opponent, seeds)
            reports[name].append({"rows": rows, "score": paired_score(rows)})
            faults[name].extend(observed)
    stable = all(len({json.dumps(report, sort_keys=True) for report in runs}) == 1 for runs in reports.values())
    eligible = args.suite == "qualify" and args.repeat == 2 and stable and not any(faults.values())
    output = {
        "benchmark": benchmark["id"],
        "candidate": str(candidate),
        "suite": args.suite,
        "repeat": args.repeat,
        "results": reports,
        "faults": faults,
        "repeatable": stable,
        "recordEligible": eligible,
    }
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps(output, indent=2, sort_keys=True) + "\n")
    print(json.dumps({"recordEligible": eligible, "out": str(out / "report.json")}, sort_keys=True))


if __name__ == "__main__":
    main()
