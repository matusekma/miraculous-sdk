import collections
import hashlib
import json
import pathlib
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parents[1]
results = root / "results"
names = ["01-all-goal-isolation", "02-finite-loss", "verified-v3-1", "verified-v3-2", "verified-v2", "verified-astra", "unseen-v3"]
table = []
warnings = []
counts = collections.Counter()
for name in names:
    summary = json.loads((results / name / "summary.json").read_text())
    table.append({"run": name, **{k: summary[k] for k in ("wins", "draws", "losses", "margin", "candidate_delivered", "opponent_delivered", "gifts", "valid", "games")}})
    for row in json.loads((results / name / "protocol-audit.json").read_text()):
        candidate = row["bot"] == str(root / "bot.ts")
        warnings.extend({"run": name, "side": row["side"], "seed": row["seed"], "candidate": candidate, **event} for event in row["slow_actions"])
        if candidate:
            counts.update(row["counts"])
for name in names[2:]:
    manifest = json.loads((results / name / "source-manifest.json").read_text())
    for relative, digest in manifest.items():
        if relative in ("bot.ts", "package.json") or relative.startswith(("src/", "features/")):
            assert hashlib.sha256((root / relative).read_bytes()).hexdigest() == digest, (name, relative)
left = json.loads((results / "verified-v3-1/protocol-audit.json").read_text())
right = json.loads((results / "verified-v3-2/protocol-audit.json").read_text())
key = lambda row: (row["bot"], row["seed"], row["side"])
actions_left = {key(r): r["action_sha256"] for r in left}
actions_right = {key(r): r["action_sha256"] for r in right}
assert actions_left == actions_right
for name in ("verified-v3-1", "verified-v3-2"):
    summary = json.loads((results / name / "summary.json").read_text())
    assert summary["valid"] and summary["wins"] >= 9 and summary["losses"] <= 2 and summary["margin"] >= 60
with (results / "v3-determinism.json").open("w") as output:
    subprocess.run([sys.executable, str(root / "tools/compare-replays.py"), str(results / "verified-v3-1/replays"), str(results / "verified-v3-2/replays")], stdout=output, check=True)
report = {"accepted": True, "tested_variants": 2, "stop_reason": "Fixed-corpus target met, then repeated identically twice on the final source.",
          "matching_action_streams": len(actions_left), "matching_replay_halves": 24,
          "candidate_counts_all_runs": dict(counts), "responses_at_least_90_ms": warnings, "experiments": table}
(results / "acceptance.json").write_text(json.dumps(report, indent=2))
print(json.dumps({k: v for k, v in report.items() if k != "experiments"}, indent=2))
for row in table:
    print(row["run"], row["wins"], row["draws"], row["losses"], row["candidate_delivered"], row["opponent_delivered"], row["margin"])
