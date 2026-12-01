import hashlib
import json
import os
import pathlib
import subprocess
import sys
import time
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
name = sys.argv[1]
opponent = sys.argv[2] if len(sys.argv) > 2 else "feature-challenger-v3"
seeds = sys.argv[3] if len(sys.argv) > 3 else "0-11"
folder = ROOT / "results" / name
folder.mkdir(parents=True, exist_ok=False)
env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
subprocess.run(["node", "tools/generate.ts"], cwd=ROOT, check=True, env=env)
files = [ROOT / name for name in ("bot.ts", "package.json", "README.md", "tsconfig.json")]
for directory in ("src", "features", "tools", "test"):
    files.extend(p for p in (ROOT / directory).rglob("*") if p.is_file())
with zipfile.ZipFile(folder / "source.zip", "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(files):
        archive.write(path, path.relative_to(ROOT))
manifest = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
(folder / "source-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
opponent_root = (ROOT.parent / opponent).resolve()
command = [sys.executable, "-u", "tools/run-match.py", "bot.ts", str(opponent_root / "bot.ts"), "--seeds", seeds, "--log", str(folder / "replays")]
(folder / "command.json").write_text(json.dumps(command) + "\n")
opponent_files = [opponent_root / "bot.ts", *sorted((opponent_root / "src").rglob("*.ts"))]
if (opponent_root / "package.json").exists():
    opponent_files.append(opponent_root / "package.json")
with zipfile.ZipFile(folder / "opponent-source.zip", "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for path in opponent_files:
        archive.write(path, path.relative_to(opponent_root))
opponent_manifest = {str(p.relative_to(opponent_root)): hashlib.sha256(p.read_bytes()).hexdigest() for p in opponent_files}
(folder / "opponent-manifest.json").write_text(json.dumps(opponent_manifest, indent=2) + "\n")
(folder / "match-manifest.json").write_text(json.dumps({
    "candidate_label": "feature-challenger-v8",
    "opponent_label": opponent,
    "candidate_runtime": manifest,
    "opponent_runtime": opponent_manifest,
}, indent=2) + "\n")
start = time.monotonic()
with (folder / "transcript.txt").open("w") as log:
    subprocess.run(command, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT, check=True, env=env)
subprocess.run([sys.executable, "tools/summarize.py", str(folder)], cwd=ROOT, stdout=subprocess.DEVNULL, check=True, env=env)
summary = json.loads((folder / "summary.json").read_text())
summary["elapsed_seconds"] = time.monotonic() - start
summary["margin"] = summary["candidate_delivered"] - summary["opponent_delivered"]
summary["all_seed_wins"] = summary["wins"] == len(summary["games"]) and summary["draws"] == summary["losses"] == 0
for role, audit in summary["protocol"].items():
    audit["faults"] = {k: v for k, v in audit["counts"].items() if k not in ("observations", "echoed_action_ticks") and v}
assert all(hashlib.sha256(p.read_bytes()).hexdigest() == opponent_manifest[str(p.relative_to(opponent_root))] for p in opponent_files), "opponent source changed"
summary["valid"] = all(not p["faults"] and not p["forfeits"] and not p["stderr_processes"] for p in summary["protocol"].values())
assert all(hashlib.sha256(p.read_bytes()).hexdigest() == manifest[str(p.relative_to(ROOT))] for p in files), "source changed during evaluation"
(folder / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
print(json.dumps({k: summary[k] for k in ("wins", "draws", "losses", "margin", "all_seed_wins", "valid", "elapsed_seconds")}), flush=True)
print([(g["seed"], g["candidate_delivered"], g["opponent_delivered"]) for g in summary["games"]], flush=True)
print(summary["protocol"]["candidate"], flush=True)
