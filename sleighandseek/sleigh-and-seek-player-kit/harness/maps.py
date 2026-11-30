"""The game's maps. The site draws every map at random from its seed (league_config): a seed's kind of map
(an open grid, a grid with walls, or a spatial map) and its team size (1-4 elves) come from seed % 12,
so practice and every tournament set can spread over them (practice_seeds, series_seeds); then the
size, and every count after it within limits that follow what was drawn before (DRAWS: the sizes the
parameter searches found sound, goblins and gifts for that size, kind and team). The leaderboard,
tournaments and the player kit share this one rule; practice maps are random per server (web/app.py).

For research scripts (scripts/play.py) and older tests: "small" plus the map optimizer's balanced
cells as "spatial-50/100/200" (tuned before the draft and road catches became the only rules).
"""
from __future__ import annotations

import dataclasses
import json
import math
import os
import random
import secrets

from game.config import GameConfig

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SMALL = GameConfig(n_nodes=10, n_elves=1, n_goblins=2, n_gifts=3, n_roadblocks=2, t_max=80)
LEAGUE_RULES = SMALL           # the rules are fixed (game/config.py): roads dangerous, the draft, ...

KINDS = ("grid", "walls", "spatial")
TEAMS = (1, 2, 3, 4)
COMBOS = tuple((kind, elves) for elves in TEAMS for kind in KINDS)   # seed % 12 -> (kind, elves)
N_MIN, N_MAX = 400, 1500       # tiles (nodes); smaller maps add luck (design/parameter-method.md)
# Goblins: one-elf goblins x GOBLINS[kind] x elves^GOBLIN_POWER, then x GOBLIN_SPREAD^U(-1, 1): within the
# range where both sides' skill counts for every kind and team size (design/random-maps.md). At most
# GOBLIN_CAP: a goblin team coordinating 40 on 1400 tiles took ~85 ms a move against the 100 ms limit.
GOBLINS = {"grid": 0.9, "walls": 0.9, "spatial": 1.4}
GOBLIN_POWER = 0.75
GOBLIN_SPREAD = 1.33
GOBLIN_CAP = 32
GIFT_SPREAD = 1.25             # gifts: the one-elf load per elf x GIFT_SPREAD^U(-1, 1)
T_PER_TILE = {"grid": 40, "walls": 50, "spatial": 60}                          # t_max = this x sqrt(n), ...
T_PER_ELF = 0.25                                                               # ... +25% per elf after the first
SLOW_SHARE = (0.02, 0.08)      # elf-placed slow tiles: up to this share of the tiles (design/random-maps.md)
# How a map is drawn, in the order it's drawn: the docs page and the player kit show this table.
DRAWS = [
    ("kind, n_elves", "seed % 12 picks one of 12: an open grid, a grid with walls, or a spatial map (points "
                      "joined to their nearest neighbours), with 1, 2, 3 or 4 elves"),
    ("n_nodes", f"{N_MIN}-{N_MAX} tiles (nodes), drawn log-uniformly"),
    ("n_goblins", f"for one elf 5 + log2(n_nodes / 100), at most 8; times {GOBLINS['grid']} (grids) or "
                  f"{GOBLINS['spatial']} (spatial maps) x elves^{GOBLIN_POWER}; then x{1 / GOBLIN_SPREAD:.2f} to "
                  f"x{GOBLIN_SPREAD}; at least one more than the elves, at most {GOBLIN_CAP}"),
    ("n_gifts", f"22 x (n_nodes / 100)^0.45 per elf, x{1 / GIFT_SPREAD:.2f} to x{GIFT_SPREAD}, at most half the tiles"),
    ("n_roadblocks", "2% of the tiles"),
    ("grid_snow, slow_ticks", "grids: 10-35% of the tiles are snow; a road touching snow takes 8, 12 or 16 ticks"),
    ("grid_walls", "grids with walls: 15-35% of the tiles, in 1x1, 2x2 or 3x3 blocks"),
    ("spatial_k, max_weight", "spatial maps: 3-12 roads to the nearest points per point, each taking 1 up to 8, "
                              "12 or 16 ticks"),
    ("n_slow_tiles", f"{SLOW_SHARE[0]:.0%}-{SLOW_SHARE[1]:.0%} of the tiles: the most slow tiles the Elf may place; a road "
                     "touching one takes at least slow_ticks: the snow ticks on grids, the longest road (max_weight) "
                     "on spatial maps"),
    ("t_max", "40 (grid), 50 (walls) or 60 (spatial) x sqrt(n_nodes) ticks, +25% per elf after the first"),
    ("destroy_ticks, goblin_max_dwell", "3 and 3, on every map"),
    ("slow_tiles_when", "loadout, on every map: the Elf places the slow tiles in draft step 2, right after its "
                        "loadout"),
]


# ... and the limits every map shares: the rules page, the player kit's RULES.md and play.py --rules show these
DRAWS_SHOWN = DRAWS + [("tick_timeout_ms, handshake_timeout_ms",
                        "100 and 5000 on every map: the deadlines for each move and for start-up and the pre-game")]


def combo_of(seed: int) -> tuple[str, int]:
    """(kind, elves) of map `seed`."""
    return COMBOS[seed % len(COMBOS)]


def map_name(seed: int) -> str:
    """e.g. "walls, 3 elves": what map `seed` is, before its size and counts."""
    kind, elves = combo_of(seed)
    return f"{kind}, {elves} elf" if elves == 1 else f"{kind}, {elves} elves"


def one_elf_counts(n: int) -> tuple[float, float]:
    """(goblins, gifts) that balanced one elf on an n-tile grid in the searches."""
    return min(8.0, 5.0 + math.log2(n / 100)), 22.0 * (n / 100) ** 0.45


def league_config(seed: int) -> GameConfig:
    """The site's map for `seed` (DRAWS), the same everywhere: both sides, replays, the player kit."""
    kind, elves = combo_of(seed)
    rng = random.Random(f"map/{seed}")
    spread = lambda f: f ** rng.uniform(-1, 1)                          # noqa: E731  (log-uniform)
    n = round(math.exp(rng.uniform(math.log(N_MIN), math.log(N_MAX))))
    goblins1, gifts1 = one_elf_counts(n)
    goblins = round(GOBLINS[kind] * goblins1 * elves ** GOBLIN_POWER * spread(GOBLIN_SPREAD))
    goblins = max(elves + 1, min(GOBLIN_CAP, goblins))
    gifts = min(n // 2, max(elves, round(gifts1 * elves * spread(GIFT_SPREAD))))
    if kind == "spatial":
        shape = dict(graph_kind="spatial", spatial_k=rng.randint(3, 12), min_weight=1,
                     max_weight=rng.choice((8, 12, 16)))
    else:
        shape = dict(graph_kind="grid", min_weight=1, max_weight=1, grid_snow=round(rng.uniform(0.10, 0.35), 3),
                     slow_ticks=rng.choice((8, 12, 16)),
                     grid_walls=round(rng.uniform(0.15, 0.35), 3) if kind == "walls" else 0.0,
                     grid_wall_size=rng.choice((1, 2, 3)) if kind == "walls" else 1)
    # elf-placed slow tiles, drawn last: every earlier draw of a seed stays as it was
    shape.setdefault("slow_ticks", shape["max_weight"])                # spatial: as slow as its longest road
    slow = dict(n_slow_tiles=max(1, round(rng.uniform(*SLOW_SHARE) * n)), slow_tiles_when="loadout")
    return dataclasses.replace(
        SMALL, n_nodes=n, n_elves=elves, n_goblins=goblins, n_gifts=gifts, n_roadblocks=max(1, round(0.02 * n)),
        destroy_ticks=3, goblin_max_dwell=3,
        t_max=round(T_PER_TILE[kind] * math.sqrt(n) * (1 + T_PER_ELF * (elves - 1))), **shape, **slow)


T_MAX = round(max(T_PER_TILE.values()) * math.sqrt(N_MAX) * (1 + T_PER_ELF * (max(TEAMS) - 1)))  # the longest


def league_seed(combo: tuple[str, int], rng: random.Random | None = None) -> int:
    """A fresh map of `combo` (kind, elves): a seed that combo_of maps to it."""
    k = rng.randrange(2**31 // len(COMBOS)) if rng else secrets.randbelow(2**31 // len(COMBOS))
    return k * len(COMBOS) + COMBOS.index(combo)


def practice_seeds() -> list[int]:
    """Fresh practice maps: one of each kind and team size (12)."""
    return [league_seed(c) for c in COMBOS]


def series_seeds(n: int) -> list[int]:
    """A map sequence (one set of a match): the kinds and the team sizes each go round in a random order
    of their own, so any 3 maps in a row are 3 kinds, any 4 have 4 team sizes, and the first 12 are 12
    different (kind, elves); every size and count is random."""
    rng = random.SystemRandom()
    kinds, teams = rng.sample(KINDS, len(KINDS)), rng.sample(TEAMS, len(TEAMS))
    return [league_seed((kinds[i % len(kinds)], teams[i % len(teams)])) for i in range(n)]


def balanced_configs(n_nodes: int | None = None, n_elves: int | None = None,
                     base: GameConfig = SMALL) -> list[GameConfig]:
    """The map optimizer's balanced cells (small ER + spatial), optionally filtered by size and elf
    count, with the other knobs (destroy and dwell ticks, ...) taken from `base`."""
    out = []
    for name in ("balanced_configs.json", "balanced_configs_spatial.json"):
        path = os.path.join(REPO, "data", name)
        if not os.path.exists(path):
            continue
        with open(path) as f:
            for r in json.load(f):
                if (n_nodes is None or r["n_nodes"] == n_nodes) and (n_elves is None or r["n_elves"] == n_elves):
                    out.append(dataclasses.replace(
                        base, n_nodes=r["n_nodes"], n_elves=r["n_elves"], n_goblins=r["n_goblins"],
                        n_gifts=r["n_gifts"], n_roadblocks=r["n_roadblocks"],
                        graph_kind=r.get("graph_kind", "er"), edge_prob=r.get("edge_prob", 0.35),
                        spatial_k=r.get("spatial_k", 4), max_weight=r["max_weight"], t_max=r["t_max"]))
    return out


def map_presets(base: GameConfig = SMALL) -> dict[str, GameConfig]:
    out = {"small": base}
    path = os.path.join(REPO, "data", "balanced_configs_spatial.json")
    if not os.path.exists(path):
        return out
    with open(path) as f:
        rows = [r for r in json.load(f) if r["n_elves"] == 1]
    for r in sorted(rows, key=lambda r: (r["n_nodes"], r["n_goblins"])):
        out.setdefault(f"spatial-{r['n_nodes']}", dataclasses.replace(
            base, graph_kind="spatial", n_nodes=r["n_nodes"], n_goblins=r["n_goblins"],
            spatial_k=r["spatial_k"], max_weight=r["max_weight"], n_roadblocks=r["n_roadblocks"],
            n_gifts=r["n_gifts"], t_max=r["t_max"]))
    return out
