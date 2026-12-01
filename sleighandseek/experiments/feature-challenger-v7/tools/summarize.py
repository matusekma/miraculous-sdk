import collections
import fractions
import json
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parents[1]
folder = pathlib.Path(sys.argv[1])
rows = json.loads((folder / "protocol-audit.json").read_text())
candidate = str(root / "bot.ts")
seeds = sorted({row["seed"] for row in rows})
games = []
for seed in seeds:
    halves = [row for row in rows if row["seed"] == seed and row["side"] == "elf"]
    own = next(row for row in halves if row["bot"] == candidate)["result"]
    opponent = next(row for row in halves if row["bot"] != candidate)["result"]
    games.append({"seed": seed, "candidate_delivered": own["delivered"], "opponent_delivered": opponent["delivered"],
                  "gifts": own["n_gifts"], "winner": "candidate" if own["score"] > opponent["score"] else
                  "opponent" if own["score"] < opponent["score"] else "draw"})
summary = {"games": games, "wins": sum(g["winner"] == "candidate" for g in games),
           "draws": sum(g["winner"] == "draw" for g in games), "losses": sum(g["winner"] == "opponent" for g in games),
           "candidate_delivered": sum(g["candidate_delivered"] for g in games),
           "opponent_delivered": sum(g["opponent_delivered"] for g in games), "gifts": sum(g["gifts"] for g in games)}
margin = sum((fractions.Fraction(g["candidate_delivered"] - g["opponent_delivered"], g["gifts"]) for g in games), fractions.Fraction()) / len(games)
summary["normalized_margin"] = {"exact": str(margin), "percentage_points": float(margin * 100)}
summary["protocol"] = {}
for bot in sorted({row["bot"] for row in rows}):
    group = [row for row in rows if row["bot"] == bot]
    counts = collections.Counter()
    maxima = collections.defaultdict(float)
    for row in group:
        counts.update(row["counts"])
        for phase, value in row["max_response_ms"].items():
            maxima[phase] = max(maxima[phase], value)
    summary["protocol"]["candidate" if bot == candidate else "opponent"] = {
        "bot": bot, "processes": len(group), "counts": dict(counts), "max_response_ms": dict(maxima),
        "forfeits": sum(bool(row["forfeit"]) for row in group),
        "stderr_processes": sum(bool(row["stderr_tail"]) for row in group)}
(folder / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
print(json.dumps(summary, indent=2))
