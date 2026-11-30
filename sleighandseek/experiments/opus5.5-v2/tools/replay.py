#!/usr/bin/env python3
"""Play one half and show how its gifts were lost: deliveries/catches per 50 ticks, then each catch.

  python3 tools/replay.py SEED ELF GOBLIN [--catches N] [--from T --to T] [--save game.json]

ELF / GOBLIN are player specs as in bench.py (path/to/bot.ts [args] | random | greedy).
"""
from __future__ import annotations

import argparse
import dataclasses
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bench import default_node, policy  # noqa: E402  (bench.py also puts the player kit on sys.path)
from game.graph_gen import generate_scenario  # noqa: E402
from harness.maps import league_config, map_name  # noqa: E402
from protocol.game_loop import play_game  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("seed", type=int)
    ap.add_argument("elf")
    ap.add_argument("goblin")
    ap.add_argument("--catches", type=int, default=12, help="catch events to print")
    ap.add_argument("--from", dest="t0", type=int, default=0)
    ap.add_argument("--to", dest="t1", type=int, default=10**9)
    ap.add_argument("--save", help="write the full log (viewer.html format) here")
    a = ap.parse_args()
    node = default_node()
    cfg = league_config(a.seed)
    sc = generate_scenario(dataclasses.replace(cfg, seed=a.seed))
    res, log = play_game(cfg, policy(a.elf, "elf", cfg, node), policy(a.goblin, "goblin", cfg, node),
                         scenario=sc, seed=a.seed, record=True)
    if a.save:
        with open(a.save, "w") as f:
            json.dump(log, f)
    print(f"{map_name(a.seed)} n={cfg.n_nodes} goblins={cfg.n_goblins} gifts={cfg.n_gifts} t_max={cfg.t_max} "
          f"slow={cfg.slow_ticks}: delivered {res['delivered']}, destroyed {res['destroyed']}, {res['ticks']} ticks")
    frames = log["frames"]
    for f in frames:   # in memory the keys are ints; in a saved log they are strings
        f["gift_status"] = {str(k): v for k, v in f["gift_status"].items()}
    buckets: dict[int, list[int]] = {}
    prev = frames[0]
    events = []
    for f in frames[1:]:
        b = (f["tick"] - 1) // 50
        st, pst = f["gift_status"], prev["gift_status"]
        d = sum(1 for g, s in st.items() if s == "delivered" and pst[g] != "delivered")
        c = sum(1 for g, s in st.items() if s == "destroying" and pst[g] == "carried")
        x = buckets.setdefault(b, [0, 0])
        x[0] += d
        x[1] += c
        if c and a.t0 <= f["tick"] <= a.t1:
            events.append((prev, f))
        prev = f
    print("per 50 ticks (delivered/caught): " + " ".join(f"{v[0]}/{v[1]}" for _, v in sorted(buckets.items())))
    for pf, f in events[: a.catches]:
        lost = []
        for ei, (e0, e1) in enumerate(zip(pf["elves"], f["elves"])):
            gone = [g for g in e0["carrying"] if g not in e1["carrying"] and f["gift_status"][str(g)] != "delivered"]
            if gone:
                lost.append(f"elf{ei} {e0['node']}{'~' + str(e0['transit']) if e0['transit'] else ''}"
                            f"->{e1['node']}{'~' + str(e1['transit']) if e1['transit'] else ''} lost {len(gone)}")
        gob = [f"g{gi}:{g['node'] if g['node'] is not None else '~' + str(g['transit']['to'])}"
               f"{'(d' + str(g['destroy_timer']) + ')' if g['destroy_timer'] else ''}" for gi, g in enumerate(f["goblins"])]
        print(f"tick {f['tick']}: {'; '.join(lost)} | moves elf={f['moves']['elf']} | {' '.join(gob)}")


if __name__ == "__main__":
    main()
