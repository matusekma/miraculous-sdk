#!/usr/bin/env python3
"""Parallel benchmark for Sleigh & Seek bots, on the player kit's own engine and subprocess runner.

  python3 tools/bench.py match bot/bot.ts greedy --seeds random:48     # both sides, like the site
  python3 tools/bench.py side --elf bot/bot.ts --goblin random          # one side only
  python3 tools/bench.py match bot/bot.ts tools/snapshots/v1/bot.ts --map spatial --elves 2

Players: random | greedy (this bot with --greedy) | path/to/bot.ts [args] | bot:<command line>.
.ts/.js files run with Node 24 when nvm has it (the site's version), else `node`. Our bot's own
statistics (worst tick time, catches its safety model called impossible) come through SNS_STATS.
"""
from __future__ import annotations

import argparse
import dataclasses
import glob
import json
import os
import random
import shlex
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # this bot's folder


def find_kit(start: str) -> str:
    d = start
    while True:
        cand = os.path.join(d, "sleigh-and-seek-player-kit")
        if os.path.isdir(cand):
            return cand
        parent = os.path.dirname(d)
        if parent == d:
            sys.exit("sleigh-and-seek-player-kit not found above " + start)
        d = parent


KIT = find_kit(ROOT)
sys.path.insert(0, KIT)

from game.graph_gen import generate_scenario  # noqa: E402
from harness.maps import COMBOS, KINDS, TEAMS, league_config, league_seed, map_name  # noqa: E402
from protocol.base import RandomPolicy  # noqa: E402
from protocol.game_loop import play_game  # noqa: E402
from protocol.runner import SubprocessBotPolicy  # noqa: E402


def default_node() -> str:
    found = sorted(glob.glob(os.path.expanduser("~/.nvm/versions/node/v24.*/bin/node")),
                   key=lambda p: [int(x) for x in p.split("/v")[-1].split("/")[0].split(".")])
    return found[-1] if found else "node"


def command(spec: str, node: str) -> tuple[list[str], str | None] | None:
    if spec == "random":
        return None
    if spec == "greedy":
        spec = f"{os.path.join(ROOT, 'bot.ts')} --greedy"
    if spec.startswith("bot:"):
        return shlex.split(spec[4:]), None
    parts = shlex.split(spec)
    path = os.path.abspath(parts[0])
    if not os.path.isfile(path):
        sys.exit(f"no such bot: {parts[0]}")
    runner = [sys.executable, "-u"] if path.endswith(".py") else [node]
    return runner + [path] + parts[1:], os.path.dirname(path)


def policy(spec: str, side: str, cfg, node: str):
    cmd = command(spec, node)
    if cmd is None:
        return RandomPolicy()
    return SubprocessBotPolicy(cmd[0], side, cfg, name=spec, cwd=cmd[1])


def run_half(task: tuple) -> dict:
    seed, elf, goblin, node = task
    cfg = league_config(seed)
    scenario = generate_scenario(dataclasses.replace(cfg, seed=seed))
    fd, stats = tempfile.mkstemp(prefix="sns-stats-", suffix=".jsonl")
    os.close(fd)
    os.environ["SNS_STATS"] = stats
    t0 = time.time()
    try:
        result, _ = play_game(cfg, policy(elf, "elf", cfg, node), policy(goblin, "goblin", cfg, node),
                              scenario=scenario, seed=seed, record=False)
    finally:
        os.environ.pop("SNS_STATS", None)
    with open(stats) as f:
        lines = [json.loads(x) for x in f if x.strip()]
    os.unlink(stats)
    bot = {d.get("side"): {k: v for k, v in d.items() if k != "result"} for d in lines}
    return {"seed": seed, "map": map_name(seed), "n": cfg.n_nodes, "elf": elf, "goblin": goblin,
            "secs": round(time.time() - t0, 1), "bot": bot,
            **{k: result.get(k) for k in ("score", "delivered", "destroyed", "ticks", "n_gifts", "forfeit")}}


def seeds_from(text: str, kind: str | None, elves: int | None, rng_seed: int | None) -> list[int]:
    if text.startswith("random:"):
        rng = random.Random(rng_seed)
        combos = [c for c in COMBOS if kind in (None, c[0]) and elves in (None, c[1])]
        return [league_seed(combos[i % len(combos)], rng) for i in range(int(text[7:]))]
    out: list[int] = []
    for part in text.split(","):
        a, _, b = part.partition("-")
        out += range(int(a), int(b or a) + 1)
    return out


def bot_note(r: dict) -> str:
    notes = []
    for side, d in sorted(r["bot"].items()):
        if d.get("maxMs") is not None:
            notes.append(f"{side[0]}:{d['maxMs']:.0f}ms")
        if d.get("unexpected"):
            notes.append(f"UNEXPECTED={d['unexpected']}")
    if r["forfeit"]:
        notes.append(f"FORFEIT {r['forfeit']}")
    return " ".join(notes)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["match", "side"])
    ap.add_argument("players", nargs="*", help="match: A B")
    ap.add_argument("--elf")
    ap.add_argument("--goblin")
    ap.add_argument("--seeds", default="random:24")
    ap.add_argument("--rng", type=int, default=None, help="fix the random:N seed draw")
    ap.add_argument("--map", choices=KINDS)
    ap.add_argument("--elves", type=int, choices=TEAMS)
    ap.add_argument("--jobs", type=int, default=max(1, (os.cpu_count() or 2) // 2))
    ap.add_argument("--node", default=default_node())
    ap.add_argument("--out", help="write every half's result as JSON lines here")
    args = ap.parse_args()

    seeds = seeds_from(args.seeds, args.map, args.elves, args.rng)
    if args.mode == "match":
        if len(args.players) != 2:
            ap.error("match needs two players")
        a, b = args.players
        tasks = [(s, a, b, args.node) for s in seeds] + [(s, b, a, args.node) for s in seeds]
    else:
        if not (args.elf and args.goblin):
            ap.error("side needs --elf and --goblin")
        tasks = [(s, args.elf, args.goblin, args.node) for s in seeds]
    print(f"seeds: {','.join(map(str, seeds))}\nnode: {args.node}, jobs: {args.jobs}, halves: {len(tasks)}", flush=True)

    results: list[dict] = []
    t0 = time.time()
    with ProcessPoolExecutor(max_workers=args.jobs) as ex:
        futs = [ex.submit(run_half, t) for t in tasks]
        for f in as_completed(futs):
            r = f.result()
            results.append(r)
            print(f"  {r['map']:<16} {r['n']:>4}n seed {r['seed']:>10}  elf={r['elf']:<22.22} goblin={r['goblin']:<22.22} "
                  f"{r['score']:>3}/{r['n_gifts']:<3} ({r['score'] / r['n_gifts']:.0%}) {r['ticks']:>5}t {r['secs']:>5}s {bot_note(r)}",
                  flush=True)
    if args.out:
        with open(args.out, "w") as f:
            for r in results:
                f.write(json.dumps(r) + "\n")

    print(f"\n{len(results)} halves in {time.time() - t0:.0f}s")
    worst = max(((d.get("maxMs") or 0) for r in results for d in r["bot"].values()), default=0)
    unexpected = sum((d.get("unexpected") or 0) for r in results for d in r["bot"].values())
    forfeits = sum(1 for r in results if r["forfeit"])
    print(f"worst tick {worst:.0f} ms, unexpected catches {unexpected}, forfeits {forfeits}")

    if args.mode == "side":
        by: dict[str, list[float]] = {}
        for r in results:
            by.setdefault(r["map"], []).append(r["score"] / r["n_gifts"])
        for name in sorted(by, key=lambda m: [map_name(i) for i in range(len(COMBOS))].index(m)):
            v = by[name]
            print(f"  {name:<16} delivered {sum(v) / len(v):6.1%}  ({len(v)} maps)")
        allv = [r["score"] / r["n_gifts"] for r in results]
        print(f"  {'all':<16} delivered {sum(allv) / len(allv):6.1%}")
        return

    half = {(r["seed"], r["elf"]): r for r in results}
    pts, margins, rows = [], [], {}
    for s in seeds:
        ra, rb = half[(s, a)], half[(s, b)]
        p = 1.0 if ra["score"] > rb["score"] else 0.5 if ra["score"] == rb["score"] else 0.0
        m = (ra["score"] - rb["score"]) / ra["n_gifts"]
        pts.append(p)
        margins.append(m)
        rows.setdefault(map_name(s), []).append((p, m, ra["score"] / ra["n_gifts"], rb["score"] / rb["n_gifts"]))
    print(f"\nA = {a}\nB = {b}")
    for name in [map_name(i) for i in range(len(COMBOS))]:
        if name in rows:
            v = rows[name]
            print(f"  {name:<16} A points {sum(x[0] for x in v) / len(v):.2f}  margin {sum(x[1] for x in v) / len(v):+6.1%}"
                  f"   A elf {sum(x[2] for x in v) / len(v):6.1%}  B elf {sum(x[3] for x in v) / len(v):6.1%}  ({len(v)})")
    print(f"  {'all':<16} A points {sum(pts) / len(pts):.2f}  margin {sum(margins) / len(margins):+6.1%}"
          f"   (W {pts.count(1.0)} D {pts.count(0.5)} L {pts.count(0.0)})")


if __name__ == "__main__":
    main()
