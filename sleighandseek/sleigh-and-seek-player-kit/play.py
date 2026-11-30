"""Sleigh & Seek player kit: play bots against each other on your machine, under the site's rules.

  python play.py my_bot.py random                      # a game on each of 12 new random maps
  python play.py my_bot.py my_bot.py --log logs        # against itself, keeping every half's full log
  python play.py --elf my_bot.py --goblin random       # one side only: your Elf vs their Goblin
  python play.py "bot:java -cp out Bot" random --map walls --elves 3 --seeds random:30

Maps: drawn at random from their seed, as on the site: an open grid, a grid with walls or a spatial map
with long roads, 1-4 elves, 400-1500 nodes, and goblins, gifts and the rest to match (--rules prints how
each is drawn). By default new maps of every kind and number of elves in turn; a seed always gives the
same map, so a tournament game's seed replays that map here.

Players: random (a built-in bot moving at random), a bot file (.py runs with this
Python, .js/.ts with node), or bot:<command> for anything else (a compiled C++/Java/C# bot).
A game is one map played on both sides (two halves); whoever delivers more as Elf wins it.
Bots run as plain processes here (no sandbox): what they print to stderr shows in this terminal.
Open a log in viewer.html to watch that half.
"""
import argparse
import dataclasses
import json
import os
import random
import re
import shlex
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from game.graph_gen import generate_scenario
from harness.maps import COMBOS, DRAWS_SHOWN, KINDS, TEAMS, combo_of, league_config, league_seed, map_name
from protocol.game_loop import play_game
from protocol.base import RandomPolicy
from protocol.runner import SubprocessBotPolicy

BUILTINS = {"random": RandomPolicy}


def player(spec: str):
    """A function side, config -> a fresh policy for one game (subprocess bots: a fresh process)."""
    if spec in BUILTINS:
        return lambda side, cfg: BUILTINS[spec]()
    if spec.startswith("bot:"):
        cmd, cwd = shlex.split(spec[4:], posix=os.name != "nt"), None      # Windows: keep C:\ paths
    elif spec.endswith((".py", ".js", ".ts")) and os.path.isfile(spec):
        path = os.path.abspath(spec)
        cmd = [sys.executable, "-u", path] if spec.endswith(".py") else ["node", path]
        cwd = os.path.dirname(path)                 # the entry's folder; on the site it is the archive's root
                                                    # (the same when the entry sits there, as it should)
    else:
        sys.exit(f"unknown player {spec!r}: random | <file>.py/.js/.ts | bot:<command>")
    return lambda side, cfg: SubprocessBotPolicy(cmd, side, cfg, name=spec, cwd=cwd)


def seeds_from(text: str, kind: str | None, elves: int | None) -> list[int]:
    """'random:12' (new ones every run: of that kind and number of elves, else every one in turn), '1-6',
    '1,4,9' or '3'."""
    if text.startswith("random:"):
        rng = random.Random()
        combos = [c for c in COMBOS if kind in (None, c[0]) and elves in (None, c[1])]
        return [league_seed(combos[i % len(combos)], rng) for i in range(int(text[7:]))]
    out = []
    for part in text.split(","):
        a, _, b = part.partition("-")
        out += range(int(a), int(b or a) + 1)
    return out


def game(cfg, elf, goblin, names, seed, scenario, log_dir, label, n):
    result, log = play_game(cfg, elf("elf", cfg), goblin("goblin", cfg), scenario=scenario, seed=seed,
                            record=bool(log_dir))
    if log_dir:
        doc = {"id": f"{label}-seed{seed}-g{n}", "time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
               "kind": "local", "map": label, "seed": seed, "game": n, "elf": names[0], "goblin": names[1], **log}
        name = re.sub(r"[^A-Za-z0-9_.-]+", "_", f"{doc['id']}-{names[0]}-vs-{names[1]}")[:150] + ".json"
        with open(os.path.join(log_dir, name), "w") as f:
            json.dump(doc, f, separators=(",", ":"))
    return result


def said(r) -> str:
    """A half's result in a few words: delivered of all, and what became of the rest: destroyed by the
    Goblins, or left when the half ended early (time ran out, or a forfeit), being destroyed included."""
    left = r["n_gifts"] - r["delivered"] - r["destroyed"]
    parts = [f"{r['destroyed']} destroyed"] if r["destroyed"] else []
    if left:
        parts.append(f"{left} left" + ("" if r.get("forfeit") else " when time ran out"))
    if r.get("forfeit"):
        parts.append(f"{r['forfeit']} forfeited: {r.get('forfeit_reason') or '?'}")
    return f"{r['score']}/{r['n_gifts']}" + (f" ({', '.join(parts)})" if parts else "")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], epilog=__doc__.split("\n\n", 1)[1],
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("players", nargs="*", metavar="A B", help="two players: a game on each map (both sides)")
    ap.add_argument("--elf", help="one side only: the Elf player")
    ap.add_argument("--goblin", help="one side only: the Goblin player")
    ap.add_argument("--map", default="mix", choices=["mix", *KINDS],
                    help="random maps of this kind only (default mix: every kind in turn, as on the site)")
    ap.add_argument("--elves", type=int, choices=TEAMS, help="random maps with this many elves only")
    ap.add_argument("--seeds", default="random:12",
                    help="maps to play: random:N (default random:12, new ones every run), 1-50, or 1,7,9")
    ap.add_argument("--log", metavar="DIR", help="write each half's full log here (open it in viewer.html)")
    ap.add_argument("--rules", action="store_true", help="print how every map is drawn and exit")
    args = ap.parse_args()

    if args.rules:
        print(json.dumps({"draws": [{"settings": k, "how": how} for k, how in DRAWS_SHOWN],
                          "example": dataclasses.asdict(league_config(0))}, indent=1))
        return
    one_side = args.elf or args.goblin
    if (len(args.players) != 2 or one_side) and not (args.elf and args.goblin and not args.players):
        ap.error("give two players (games), or --elf and --goblin (one side)")
    kind = None if args.map == "mix" else args.map
    if (kind or args.elves) and not args.seeds.startswith("random:"):
        ap.error("--map and --elves pick random maps: with your own seeds, each seed is its own map")
    seeds = seeds_from(args.seeds, kind, args.elves)
    print(f"maps (seeds): {','.join(map(str, seeds))}   (play them again: --seeds {','.join(map(str, seeds))})\n")
    if args.log:
        os.makedirs(args.log, exist_ok=True)

    if one_side:
        elf, goblin = player(args.elf), player(args.goblin)
        print(f"{args.elf} as Elf vs {args.goblin} as Goblin")
    else:
        (a, b), (pa, pb) = args.players, (player(p) for p in args.players)
        print(f"A = {a}, B = {b} (each plays Elf once per map; more deliveries as Elf wins)")
    tally = {}                                     # map kind -> [delivered, of] (one side) or wins (games)
    for s in seeds:
        name, cfg = map_name(s), league_config(s)
        label = f"{combo_of(s)[0]}-{combo_of(s)[1]}e"
        where = f"{name:<16} {cfg.n_nodes:>4} nodes, seed {s}"
        if one_side:
            r = game(cfg, elf, goblin, (args.elf, args.goblin), s, None, args.log, label, 1)
            t = tally.setdefault(name, [0, 0])
            t[0], t[1] = t[0] + r["score"], t[1] + cfg.n_gifts
            print(f"{where}: delivered {said(r)}")
            continue
        scenario = generate_scenario(dataclasses.replace(cfg, seed=s))     # both games: the same map
        r1 = game(cfg, pa, pb, (a, b), s, scenario, args.log, label, 1)
        r2 = game(cfg, pb, pa, (b, a), s, scenario, args.log, label, 2)
        won = "A" if r1["score"] > r2["score"] else "B" if r2["score"] > r1["score"] else "draw"
        tally.setdefault(name, {"A": 0, "B": 0, "draw": 0})[won] += 1
        print(f"{where}: A as Elf {said(r1)}, B as Elf {said(r2)} -> "
              + ("a draw" if won == "draw" else f"{won} wins"))
    print()
    for n in (map_name(i) for i in range(len(COMBOS))):
        if n not in tally:
            continue
        t = tally[n]
        print(f"{n:<16}: " + (f"delivered {t[0]} of {t[1]} ({t[0] / t[1]:.0%})" if one_side
                              else f"A {t['A']} wins, {t['draw']} draws, B {t['B']} wins"))
    if args.log:
        print(f"\nlogs in {args.log}: open viewer.html and pick one")


if __name__ == "__main__":
    main()
