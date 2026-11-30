import gzip
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
paths = sorted([*root.rglob("*-seed*-g*.json"), *root.rglob("*-seed*-g*.json.gz")])
halves = []
checked = 0
for path in paths:
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as stream:
        log = json.load(stream)
    if "frames" not in log:
        continue
    result = log["result"]
    assert result["forfeit"] is None, (path, result)
    side = "elf" if "sol61" in log["elf"] else "goblin"
    frames = log["frames"]
    initial = frames[0]
    graph = log["graph"]
    destinations = {gift["dest"] for gift in log["gifts"]}
    if side == "elf":
        starts = [unit["node"] for unit in initial["elves"]]
        assert all(node not in destinations for node in starts), path
        assert all(node not in {unit["node"] for unit in initial["goblins"]} for node in starts), path
        assigned = [gift for unit in initial["elves"] for gift in unit["carrying"]]
        assert sorted(assigned) == sorted(gift["gid"] for gift in log["gifts"]), path
    else:
        assert all(str(unit["node"]) in graph for unit in initial["goblins"]), path
    blocked = {tuple(sorted(edge)) for edge in log["roadblocks"]}
    for previous, current in zip(frames, frames[1:]):
        moves = current["moves"][side]
        units = previous["elves" if side == "elf" else "goblins"]
        assert current["tick"] == previous["tick"] + 1, path
        assert len(moves) == len(units), path
        for unit, move in zip(units, moves):
            checked += 1
            if move is None:
                continue
            assert type(move) is int and unit["node"] is not None, (path, current["tick"], move)
            assert str(move) in graph[str(unit["node"])], (path, current["tick"], move)
            if side == "elf":
                assert tuple(sorted((unit["node"], move))) not in blocked, (path, current["tick"], move)
    halves.append({"seed": log["seed"], "side": side, **result})
seeds = sorted({half["seed"] for half in halves})
wins = 0
for seed in seeds:
    elf = next(half for half in halves if half["seed"] == seed and half["side"] == "elf")
    goblin = next(half for half in halves if half["seed"] == seed and half["side"] == "goblin")
    wins += elf["score"] > goblin["score"]
summary = {
    "games": len(seeds), "halves": len(halves), "wins": wins, "seeds": seeds,
    "legal_logged_unit_actions_checked": checked, "forfeits": 0,
    "elf_delivered": sum(half["score"] for half in halves if half["side"] == "elf"),
    "random_elf_delivered": sum(half["score"] for half in halves if half["side"] == "goblin"),
    "gifts_per_side": sum(half["n_gifts"] for half in halves if half["side"] == "elf"),
    "halves_detail": halves,
}
print(json.dumps(summary, indent=2))
