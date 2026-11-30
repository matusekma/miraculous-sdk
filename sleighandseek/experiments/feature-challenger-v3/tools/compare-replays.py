import hashlib
import json
import pathlib
import sys

left, right = map(pathlib.Path, sys.argv[1:3])
checks = []
for path in sorted(left.glob("*.json")):
    a, b = json.loads(path.read_text()), json.loads((right / path.name).read_text())
    fields = ("seed", "graph", "roadblocks", "gifts", "frames", "result")
    state_a = {key: a[key] for key in fields}
    state_b = {key: b[key] for key in fields}
    if state_a != state_b:
        raise SystemExit("replay divergence: " + path.name)
    checks.append({"file": path.name, "sha256": hashlib.sha256(json.dumps(state_a, sort_keys=True, separators=(",", ":")).encode()).hexdigest()})
if not checks or len(checks) != len(list(right.glob("*.json"))):
    raise SystemExit("replay set mismatch")
print(json.dumps({"matching_halves": len(checks), "checks": checks}, indent=2))
