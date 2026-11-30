import collections
import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
V4 = ROOT.parent / "feature-challenger-v4"
LABELS = ("baseline", "typescript", "sol56", "sol61", "astra", "v1", "v2", "v3", "heldout")
CORE = {"astra", "v1", "v2", "v3"}


def read(path):
    return json.loads(path.read_text())


def check_manifest(root, manifest):
    for relative, digest in manifest.items():
        assert hashlib.sha256((root / relative).read_bytes()).hexdigest() == digest, (root, relative, "source drift")


def audit(rows, seeds):
    assert len(rows) == len(seeds) * 4, "incomplete audit"
    assert {row["seed"] for row in rows} == set(seeds), "wrong seed set"
    for row in rows:
        assert row["result"] and not row["result"]["forfeit"] and not row["forfeit"], "forfeit"
        assert not row["stderr_tail"], "stderr"
        counts = row["counts"]
        assert counts.get("observations", 0) > 0, "missing observations"
        assert counts.get("observations") == counts.get("echoed_action_ticks"), "missing tick replies"
        assert not {k: v for k, v in counts.items() if k not in ("observations", "echoed_action_ticks") and v}, "protocol fault"
        assert all(ms < (100 if phase == "action" else 5000) for phase, ms in row["max_response_ms"].items()), "deadline"
    keys = {(row["seed"], row["bot"], row["side"]) for row in rows}
    assert len(keys) == len(rows) and len({row["bot"] for row in rows}) == 2, "duplicate or unexpected players"
    return {(row["seed"], row["side"], row["bot"]): row for row in rows}


def compare(base_rows, candidate_rows, baseline, candidate, opponent, seeds):
    base = audit(base_rows, seeds)
    trial = audit(candidate_rows, seeds)
    games = []
    for seed in seeds:
        before_elf = base[seed, "elf", baseline]
        after_elf = trial[seed, "elf", candidate]
        before_goblin = base[seed, "goblin", baseline]
        after_goblin = trial[seed, "goblin", candidate]
        assert before_elf["result"] == after_elf["result"], (seed, "Elf result changed")
        assert before_elf["action_sha256"] == after_elf["action_sha256"], (seed, "Elf actions changed")
        assert base[seed, "goblin", opponent]["action_sha256"] == trial[seed, "goblin", opponent]["action_sha256"], (seed, "opponent Goblin actions changed")
        before = base[seed, "elf", opponent]["result"]["delivered"]
        after = trial[seed, "elf", opponent]["result"]["delivered"]
        assert after <= before, (seed, "Goblin regression", before, after)
        assert before_goblin["result"] == base[seed, "elf", opponent]["result"]
        assert after_goblin["result"] == trial[seed, "elf", opponent]["result"]
        games.append({"seed": seed, "elf_delivered": after_elf["result"]["delivered"],
                      "v4_conceded": before, "v5_conceded": after, "goblin_gain": before - after})
    return games


def elf_replays(folder, entry):
    return {replay["seed"]: {k: v for k, v in replay.items() if k not in ("time", "elf")}
            for path in (folder / "replays").glob("*.json")
            if (replay := read(path))["elf"] in (entry, "bot.ts")}


def verify(prefix):
    experiments = []
    maxima = collections.defaultdict(float)
    counts = collections.Counter()
    slow = []
    for label in LABELS:
        base_folder = ROOT / "results" / ("v4-" + label)
        trial_folder = ROOT / "results" / (prefix + "-" + label)
        command = read(base_folder / "command.json")
        opponent = command[4]
        other = pathlib.Path(opponent).parent
        seeds = list(range(12, 24)) if label == "heldout" else list(range(12))
        base_manifest = read(base_folder / "source-manifest.json")
        check_manifest(V4, base_manifest["v4"])
        check_manifest(other, base_manifest["opponent"])
        check_manifest(ROOT, read(trial_folder / "source-manifest.json"))
        check_manifest(other, read(trial_folder / "opponent-manifest.json"))
        base_rows = read(base_folder / "protocol-audit.json")
        rows = read(trial_folder / "protocol-audit.json")
        games = compare(base_rows, rows, str(V4 / "bot.ts"), str(ROOT / "bot.ts"), opponent, seeds)
        base_replays = elf_replays(base_folder, str(V4 / "bot.ts"))
        trial_replays = elf_replays(trial_folder, str(ROOT / "bot.ts"))
        assert set(base_replays) == set(seeds) and base_replays == trial_replays, (label, "Elf replay divergence")
        for row in rows:
            if row["bot"] != str(ROOT / "bot.ts"):
                continue
            counts.update(row["counts"])
            for phase, ms in row["max_response_ms"].items():
                maxima[phase] = max(maxima[phase], ms)
            slow.extend({"opponent": label, "side": row["side"], "seed": row["seed"], **event} for event in row["slow_actions"])
        experiments.append({"opponent": label, "seeds": seeds, "games": games,
                            "elf_delivered": sum(g["elf_delivered"] for g in games),
                            "v4_conceded": sum(g["v4_conceded"] for g in games),
                            "v5_conceded": sum(g["v5_conceded"] for g in games),
                            "goblin_gain": sum(g["goblin_gain"] for g in games)})
    improved = [run["opponent"] for run in experiments if run["opponent"] in CORE and run["goblin_gain"] > 0]
    assert improved, "no core opponent improved"
    report = {"accepted": True, "gate": "per seed, not merely aggregate", "improved_core_opponents": improved,
              "matching_elf_halves": 108, "candidate_halves": 216, "counts": dict(counts),
              "max_response_ms": dict(maxima), "responses_at_least_90_ms": slow, "experiments": experiments}
    (ROOT / "results" / "acceptance.json").write_text(json.dumps(report, indent=2) + "\n")
    return report


if __name__ == "__main__":
    report = verify(sys.argv[1] if len(sys.argv) > 1 else "02-safe")
    print(json.dumps({k: v for k, v in report.items() if k != "experiments"}, indent=2))
    for run in report["experiments"]:
        print(run["opponent"], run["elf_delivered"], run["v4_conceded"], run["v5_conceded"], run["goblin_gain"])
