import collections
import hashlib
import json
import pathlib
import sys
from matrix import CANDIDATE_LABEL, OPPONENTS, STRONG, result_label

ROOT = pathlib.Path(__file__).resolve().parents[1]
CANDIDATE = str(ROOT / "bot.ts")


def read(path):
    return json.loads(path.read_text())


def check_manifest(root, manifest):
    assert manifest, "missing manifest"
    for relative, digest in manifest.items():
        assert hashlib.sha256((root / relative).read_bytes()).hexdigest() == digest, (root, relative, "source drift")


def audit(rows, seeds, candidate=CANDIDATE):
    assert len(rows) == len(seeds) * 4, "incomplete audit"
    keys = {(row["seed"], row["bot"], row["side"]) for row in rows}
    assert len(keys) == len(rows) and len({row["bot"] for row in rows}) == 2, "duplicate or unexpected players"
    assert {row["seed"] for row in rows} == set(seeds), "wrong seed set"
    result = {(row["seed"], row["bot"], row["side"]): row for row in rows}
    other, = {row["bot"] for row in rows} - {candidate}
    for seed in seeds:
        for side, inverse in (("elf", "goblin"), ("goblin", "elf")):
            assert result[seed, candidate, side]["result"] == result[seed, other, inverse]["result"], "inconsistent half result"
    for row in rows:
        assert row["result"] and not row["result"]["forfeit"] and not row["forfeit"], "forfeit"
        assert not row["stderr_tail"], "stderr"
        counts = row["counts"]
        assert counts.get("observations", 0) > 0, "missing observations"
        assert counts.get("observations") == counts.get("echoed_action_ticks"), "missing tick replies"
        assert not {k: v for k, v in counts.items() if k not in ("observations", "echoed_action_ticks") and v}, "protocol fault"
        assert all(ms < (100 if phase == "action" else 5000) for phase, ms in row["max_response_ms"].items()), "deadline"
    return result


def scores(rows, seeds, candidate=CANDIDATE):
    lookup = audit(rows, seeds, candidate)
    other, = {row["bot"] for row in rows} - {candidate}
    games = []
    for seed in seeds:
        own = lookup[seed, candidate, "elf"]["result"]["delivered"]
        conceded = lookup[seed, other, "elf"]["result"]["delivered"]
        games.append({"seed": seed, "candidate_delivered": own, "opponent_delivered": conceded,
                      "margin": own - conceded, "winner": "candidate" if own > conceded else "opponent" if own < conceded else "draw"})
    return games


def compare_repeat(left, right, seeds, candidate=CANDIDATE):
    a, b = audit(left, seeds, candidate), audit(right, seeds, candidate)
    assert a.keys() == b.keys(), "repeat player mismatch"
    for key in a:
        assert a[key]["result"] == b[key]["result"], (key, "repeat result divergence")
        assert a[key]["action_sha256"] == b[key]["action_sha256"], (key, "repeat action divergence")
    return len(a)


def compare_replays(left, right):
    a = {p.name: {k: v for k, v in read(p).items() if k != "time"} for p in left.glob("*.json")}
    b = {p.name: {k: v for k, v in read(p).items() if k != "time"} for p in right.glob("*.json")}
    assert len(a) == 24 and a == b, "full replay divergence"
    return len(a)


def evaluate():
    experiments, all_rows = [], []
    repeated_streams, repeated_halves = 0, 0
    unseen = read(ROOT / "results/unseen-seeds.json")
    check_manifest(ROOT, unseen["runtime"])
    for group, opponents in (("fixed", OPPONENTS), ("repeat", OPPONENTS), ("heldout", STRONG), ("unseen", STRONG)):
        seeds = unseen["seeds"] if group == "unseen" else list(range(12, 24)) if group == "heldout" else list(range(12))
        for opponent in opponents:
            folder = ROOT / "results" / result_label(group, opponent)
            source_manifest = read(folder / "source-manifest.json")
            opponent_manifest = read(folder / "opponent-manifest.json")
            match_manifest = read(folder / "match-manifest.json")
            assert match_manifest == {"candidate_label": CANDIDATE_LABEL, "opponent_label": opponent,
                                      "candidate_runtime": source_manifest, "opponent_runtime": opponent_manifest}, "match manifest mismatch"
            check_manifest(ROOT, source_manifest)
            check_manifest(ROOT.parent / opponent, opponent_manifest)
            rows = read(folder / "protocol-audit.json")
            games = scores(rows, seeds)
            summary = read(folder / "summary.json")
            assert [(g["seed"], g["candidate_delivered"], g["opponent_delivered"]) for g in games] == [
                (g["seed"], g["candidate_delivered"], g["opponent_delivered"]) for g in sorted(summary["games"], key=lambda g: seeds.index(g["seed"]))], "summary mismatch"
            if group == "repeat":
                first = ROOT / "results" / result_label("fixed", opponent)
                assert read(first / "source-manifest.json") == read(folder / "source-manifest.json"), "repeated source differs"
                assert read(first / "opponent-manifest.json") == read(folder / "opponent-manifest.json"), "repeated opponent differs"
                repeated_streams += compare_repeat(read(first / "protocol-audit.json"), rows, seeds)
                repeated_halves += compare_replays(first / "replays", folder / "replays")
            all_rows.extend(row for row in rows if row["bot"] == CANDIDATE)
            experiments.append({"group": group, "opponent": opponent, "games": games,
                                "wins": sum(g["margin"] > 0 for g in games), "draws": sum(g["margin"] == 0 for g in games),
                                "losses": sum(g["margin"] < 0 for g in games), "margin": sum(g["margin"] for g in games),
                                "nonwins": [g for g in games if g["margin"] <= 0]})
    required = [run for run in experiments if run["group"] != "unseen"]
    counts, maxima = collections.Counter(), collections.defaultdict(float)
    for row in all_rows:
        counts.update(row["counts"])
        for phase, value in row["max_response_ms"].items():
            maxima[phase] = max(maxima[phase], value)
    report = {"accepted": all(run["wins"] == 12 for run in required), "evidence_complete": True,
              "gate": "Every fixed and held-out game must be won, every fixed action stream and full replay repeated identically",
              "runtime_integrity": True, "opponent_integrity": True, "matching_action_streams": repeated_streams,
              "matching_replay_halves": repeated_halves, "candidate_halves": len(all_rows), "counts": dict(counts),
              "max_response_ms": dict(maxima), "unseen_seeds": unseen["seeds"], "experiments": experiments}
    (ROOT / "results/acceptance.json").write_text(json.dumps(report, indent=2) + "\n")
    return report


if __name__ == "__main__":
    report = evaluate()
    print(json.dumps({k: v for k, v in report.items() if k != "experiments"}, indent=2))
    for run in report["experiments"]:
        print(run["group"], run["opponent"], run["wins"], run["draws"], run["losses"], run["margin"], run["nonwins"])
    sys.exit(0 if report["accepted"] else 1)
