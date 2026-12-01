import hashlib
import json
import os
import pathlib
import secrets
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
CANDIDATE_LABEL = "feature-challenger-v8"
OPPONENTS = ("astra", "feature-challenger", "feature-challenger-v2", "feature-challenger-v3",
             "feature-challenger-v4", "feature-challenger-v5-goblin", "feature-challenger-v6",
             "feature-challenger-v7", "kit-fox-v2", "opus5.5-v2", "sol56", "sol61")
STRONG = ("feature-challenger-v4", "feature-challenger-v5-goblin", "feature-challenger-v6",
          "feature-challenger-v7", "kit-fox-v2", "opus5.5-v2")


def result_label(group, opponent):
    return "final-v8-" + group + "-" + opponent


def runtime_manifest():
    files = [ROOT / "bot.ts", ROOT / "package.json", *sorted((ROOT / "src").rglob("*.ts"))]
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def run(group):
    assert group in ("fixed", "repeat", "heldout", "unseen")
    seeds = "12-23" if group == "heldout" else "0-11"
    opponents = OPPONENTS if group in ("fixed", "repeat") else STRONG
    frozen = runtime_manifest()
    if group == "unseen":
        path = ROOT / "results/unseen-seeds.json"
        assert not path.exists(), "unseen draws cannot be silently replaced"
        sample = [12 * (1000 + secrets.randbelow(80_000_000)) + residue for residue in range(12)]
        path.write_text(json.dumps({"selection": "OS entropy, one unseen seed per residue class after final strategy freeze",
                                    "seeds": sample, "runtime": frozen}, indent=2) + "\n")
        seeds = ",".join(map(str, sample))
    for opponent in opponents:
        label = result_label(group, opponent)
        command = [sys.executable, "tools/experiment.py", label, opponent, seeds]
        print(json.dumps({"command": command}), flush=True)
        subprocess.run(command, cwd=ROOT, env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"), check=True, timeout=240)
        assert runtime_manifest() == frozen, "runtime changed during matrix"


if __name__ == "__main__":
    run(sys.argv[1])
