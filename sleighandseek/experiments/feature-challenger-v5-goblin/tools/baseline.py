import hashlib
import json
import os
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
V4 = ROOT.parent / "feature-challenger-v4"

def manifest(folder):
    files = [folder / "bot.ts", *sorted((folder / "src").rglob("*.ts"))]
    return {str(p.relative_to(folder)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}

name, opponent = sys.argv[1:3]
seeds = sys.argv[3] if len(sys.argv) > 3 else "0-11"
folder = ROOT / "results" / ("v4-" + name)
folder.mkdir(exist_ok=False)
other = (ROOT.parent / opponent).resolve()
before = {"v4": manifest(V4), "opponent": manifest(other)}
(folder / "source-manifest.json").write_text(json.dumps(before, indent=2) + "\n")
command = [sys.executable, "-u", "tools/run-match.py", str(V4 / "bot.ts"), str(other / "bot.ts"),
           "--seeds", seeds, "--log", str(folder / "replays")]
(folder / "command.json").write_text(json.dumps(command) + "\n")
start = time.monotonic()
with (folder / "transcript.txt").open("w") as log:
    subprocess.run(command, cwd=ROOT, env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"),
                   stdout=log, stderr=subprocess.STDOUT, check=True)
assert before == {"v4": manifest(V4), "opponent": manifest(other)}, "source changed"
rows = json.loads((folder / "protocol-audit.json").read_text())
elf = [r for r in rows if r["side"] == "elf"]
summary = {"v4_delivered": sum(r["result"]["delivered"] for r in elf if r["bot"] == str(V4 / "bot.ts")),
           "v4_conceded": sum(r["result"]["delivered"] for r in elf if r["bot"] != str(V4 / "bot.ts")),
           "elapsed_seconds": time.monotonic() - start}
(folder / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
print(name, summary, flush=True)
