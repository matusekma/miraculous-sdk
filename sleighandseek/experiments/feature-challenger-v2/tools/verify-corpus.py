import collections
import hashlib
import json
import os
import pathlib
import subprocess
import sys
from fractions import Fraction

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "results" / "verified"
OPPONENTS = {"astra": ROOT.parent / "astra", "feature-challenger": ROOT.parent / "feature-challenger"}
FAULTS = ["action_timeout", "tick timeout", "stale_tick", "missing_integer_tick", "malformed_json",
          "nonobject_reply", "wrong_reply_type", "malformed action", "wrong move count", "illegal_move",
          "forced_dwell_move", "invalid_loadout", "invalid_slow_tiles", "invalid_goblin_starts",
          "invalid_roadblocks", "invalid_elf_starts", "ready_timeout", "loadout_timeout",
          "slow_tiles_timeout", "goblin_setup_timeout", "elf_starts_timeout"]


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def manifest(folder):
    paths = [folder / "bot.ts"]
    for name in ["src", "features"]:
        paths.extend(p for p in (folder / name).rglob("*") if p.is_file())
    return {str(p.relative_to(folder)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths)}


def replay_hashes(folder):
    hashes = {}
    for path in sorted((folder / "replays").glob("*.json")):
        replay = json.loads(path.read_text())
        replay.pop("time", None)
        hashes[path.name] = digest(replay)
    return hashes


def aggregate(rows, bot):
    counts = collections.Counter()
    maxima = collections.defaultdict(float)
    action_hashes = {}
    for row in rows:
        if row["bot"] != str(bot):
            continue
        counts.update(row["counts"])
        for phase, value in row["max_response_ms"].items():
            maxima[phase] = max(maxima[phase], value)
        assert not row["forfeit"], row
        assert not row["stderr_tail"], row
        action_hashes[str(row["seed"]) + ":" + row["side"]] = row["action_sha256"]
    assert counts["observations"] == counts["echoed_action_ticks"]
    assert all(value == 0 for key, value in counts.items() if key not in ["observations", "echoed_action_ticks"]), counts
    return {"counts": {**{name: 0 for name in FAULTS}, **dict(counts)}, "max_response_ms": dict(maxima),
            "action_sha256": action_hashes, "forfeits": 0, "stderr_lines": 0}


def summarize(folder, opponent):
    rows = json.loads((folder / "protocol-audit.json").read_text())
    ours = {row["seed"]: row["result"] for row in rows if row["bot"] == str(ROOT / "bot.ts") and row["side"] == "elf"}
    theirs = {row["seed"]: row["result"] for row in rows if row["bot"] == str(opponent / "bot.ts") and row["side"] == "elf"}
    assert sorted(ours) == sorted(theirs) == list(range(12))
    seeds = [{"seed": seed, "candidate_delivered": ours[seed]["delivered"], "opponent_delivered": theirs[seed]["delivered"],
              "gifts": ours[seed]["n_gifts"], "outcome": "W" if ours[seed]["score"] > theirs[seed]["score"]
              else "L" if ours[seed]["score"] < theirs[seed]["score"] else "D"} for seed in range(12)]
    counts = collections.Counter(row["outcome"] for row in seeds)
    margin = sum((Fraction(row["candidate_delivered"] - row["opponent_delivered"], row["gifts"]) for row in seeds), Fraction()) / len(seeds)
    return {"seeds": seeds, "W": counts["W"], "D": counts["D"], "L": counts["L"],
            "points": str(Fraction(counts["W"]) + Fraction(counts["D"], 2)),
            "candidate_delivered": sum(row["candidate_delivered"] for row in seeds),
            "opponent_delivered": sum(row["opponent_delivered"] for row in seeds),
            "gifts": sum(row["gifts"] for row in seeds), "normalized_margin": str(margin),
            "protocol": {"candidate": aggregate(rows, ROOT / "bot.ts"), "opponent": aggregate(rows, opponent / "bot.ts")}}


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    before = {"candidate": manifest(ROOT), **{name: manifest(path) for name, path in OPPONENTS.items()}}
    (OUTPUT / "source-manifest.json").write_text(json.dumps(before, indent=2) + "\n")
    summary = {}
    for name, opponent in OPPONENTS.items():
        runs = []
        for repetition in [1, 2]:
            folder = OUTPUT / name / ("run-" + str(repetition))
            folder.mkdir(parents=True, exist_ok=True)
            command = [sys.executable, "-u", "tools/run-match.py", "bot.ts", str(opponent / "bot.ts"),
                       "--seeds", "0-11", "--log", str(folder / "replays")]
            (folder / "command.json").write_text(json.dumps(command) + "\n")
            with (folder / "transcript.txt").open("w") as output:
                subprocess.run(command, cwd=ROOT, stdout=output, stderr=subprocess.STDOUT,
                               env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"}, check=True, timeout=300)
            runs.append(summarize(folder, opponent))
            print(name, repetition, {key: runs[-1][key] for key in ["W", "D", "L", "candidate_delivered", "opponent_delivered"]}, flush=True)
        first = replay_hashes(OUTPUT / name / "run-1")
        second = replay_hashes(OUTPUT / name / "run-2")
        assert len(first) == 24 and first == second, name + " replay nondeterminism"
        for bot in ["candidate", "opponent"]:
            assert runs[0]["protocol"][bot]["action_sha256"] == runs[1]["protocol"][bot]["action_sha256"]
        assert runs[0]["seeds"] == runs[1]["seeds"]
        summary[name] = {**runs[0], "repeat_protocol": runs[1]["protocol"], "identical_halves": 24, "replay_sha256": first}
    after = {"candidate": manifest(ROOT), **{name: manifest(path) for name, path in OPPONENTS.items()}}
    assert before == after, "Source changed during verification"
    (OUTPUT / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    assert all(item["W"] > item["L"] for item in summary.values()), "Candidate did not beat both opponents"
    print("PASS: 48 distinct halves replay identically, zero protocol faults, candidate beats both opponents", flush=True)


if __name__ == "__main__":
    main()
