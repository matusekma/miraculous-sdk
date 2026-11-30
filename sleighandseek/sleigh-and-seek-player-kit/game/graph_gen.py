"""L1 seeded map generation. Must be deterministic given config.seed so role-swapped
matches (design 2.8) share an identical map + gift set.

Two graph kinds (config.graph_kind):
  "er"      — Erdos-Renyi over a random spanning tree. Small-world: hop distances stay ~3-5 even at
              500 nodes, so a bigger ER map does not play bigger.
  "spatial" — random points in the unit square, each joined to its k nearest neighbours, edge weight
              ~ road length. Diameter grows ~sqrt(n), so size is real; positions are kept for display.
  "grid"    — n_nodes open tiles of a square grid with walls (connected), 4-way moves of 1 tick; a
              road touching a snow tile takes slow_ticks.
"""
from __future__ import annotations

import math
import random
import statistics
from collections import defaultdict
from dataclasses import dataclass
from typing import Optional

from .config import GameConfig


@dataclass
class Scenario:
    """Everything needed to start a game EXCEPT roadblocks and (for 'free' mode) the
    gift->elf assignment, which are decided by the players pre-game."""
    graph: dict[int, dict[int, int]]
    gift_dests: dict[int, int]        # gid -> dest node
    elf_starts: list[int]             # one start node per elf
    goblin_starts: list[int]          # one start node per goblin
    pos: Optional[list[tuple[float, float]]] = None   # node -> (x, y) in [0,1]^2 (spatial only)


def _add_edge(graph: dict[int, dict[int, int]], u: int, v: int, w: int) -> None:
    graph[u][v] = w
    graph[v][u] = w


def _gift_dests(config: GameConfig, rng: random.Random, elf_starts: list[int]) -> dict[int, int]:
    """Destinations are non-start nodes when possible, chosen seeded: a different one for each gift
    (config.distinct_dests) until every candidate has one, then again; else drawn with replacement."""
    n = config.n_nodes
    candidates = [x for x in range(n) if x not in elf_starts] or list(range(n))
    if not config.distinct_dests:
        return {gid: candidates[rng.randrange(len(candidates))] for gid in range(config.n_gifts)}
    dests: list[int] = []
    while len(dests) < config.n_gifts:              # more gifts than candidates: the rest share
        dests += rng.sample(candidates, min(len(candidates), config.n_gifts - len(dests)))
    return dict(enumerate(dests))


def generate_scenario(config: GameConfig) -> Scenario:
    if config.graph_kind == "spatial":
        return _spatial_scenario(config)
    if config.graph_kind == "grid":
        return _grid_scenario(config)
    rng = random.Random(config.seed)
    n = config.n_nodes
    graph: dict[int, dict[int, int]] = {i: {} for i in range(n)}

    def rw() -> int:
        return rng.randint(config.min_weight, config.max_weight)

    # Spanning tree first -> guarantees connectivity. Random shuffle keeps it seeded but varied.
    nodes = list(range(n))
    rng.shuffle(nodes)
    for i in range(1, n):
        u = nodes[i]
        v = nodes[rng.randrange(i)]   # attach to an earlier node
        _add_edge(graph, u, v, rw())

    # Sprinkle extra edges for density.
    for u in range(n):
        for v in range(u + 1, n):
            if v not in graph[u] and rng.random() < config.edge_prob:
                _add_edge(graph, u, v, rw())

    # Starts: elves share node 0 by default region; goblins spread from the far side.
    elf_starts = [0 for _ in range(config.n_elves)]
    goblin_starts = [(n - 1 - (i % n)) for i in range(config.n_goblins)]

    return Scenario(graph=graph, gift_dests=_gift_dests(config, rng, elf_starts),
                    elf_starts=elf_starts, goblin_starts=goblin_starts)


# --------------------------------------------------------------------------- #
# spatial maps
# --------------------------------------------------------------------------- #
def _knn_edges(pos: list[tuple[float, float]], k: int) -> set[tuple[int, int]]:
    """Symmetrized k-nearest-neighbour edges. A uniform grid (~k points per cell) keeps it ~O(n k):
    grow the searched block of cells until the k-th candidate is closer than any point outside it."""
    n = len(pos)
    side = max(1, int(math.sqrt(n / k)))
    def cell(p):
        return min(side - 1, int(p[0] * side)), min(side - 1, int(p[1] * side))
    buckets = defaultdict(list)
    for i, p in enumerate(pos):
        buckets[cell(p)].append(i)
    edges = set()
    for i, p in enumerate(pos):
        cx, cy = cell(p)
        r = 1
        while True:
            cand = [j for dx in range(-r, r + 1) for dy in range(-r, r + 1)
                    for j in buckets.get((cx + dx, cy + dy), ()) if j != i]
            near = sorted(cand, key=lambda j: (math.dist(p, pos[j]), j))[:k]
            # every point outside the block is at least r/side away from p
            if r >= side or (len(near) == k and math.dist(p, pos[near[-1]]) <= r / side):
                break
            r += 1
        edges.update((min(i, j), max(i, j)) for j in near)
    return edges


def _connect_components(pos, edges: set) -> None:
    """kNN can leave small islands: join each to the rest by its geometrically closest pair."""
    parent = list(range(len(pos)))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for u, v in edges:
        parent[find(u)] = find(v)
    comps = defaultdict(list)
    for i in range(len(pos)):
        comps[find(i)].append(i)
    ordered = sorted(comps.values(), key=min)
    merged = list(ordered[0])
    for comp in ordered[1:]:
        i, j = min(((i, j) for i in comp for j in merged),
                   key=lambda t: (math.dist(pos[t[0]], pos[t[1]]), t))
        edges.add((min(i, j), max(i, j)))
        merged += comp


def _grid_scenario(config: GameConfig) -> Scenario:
    """A square grid trimmed to exactly n_nodes open tiles: wall blocks (grid_wall_size squared) at
    random, then the few leftover tiles from the edges (least-connected first), never cutting the
    open tiles apart."""
    rng = random.Random(config.seed)
    n, s = config.n_nodes, config.grid_wall_size
    side = max(2, math.ceil(math.sqrt(n / (1 - config.grid_walls))))
    open_ = {(x, y) for x in range(side) for y in range(side)}

    def nbrs(t):
        x, y = t
        return [p for p in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if p in open_]

    def connected_without(cut):
        rest = open_ - cut
        start = next(iter(rest))
        seen, stack = {start}, [start]
        while stack:
            for p in nbrs(stack.pop()):
                if p not in seen and p not in cut:
                    seen.add(p)
                    stack.append(p)
        return len(seen) == len(rest)

    tries = 0
    while config.grid_walls > 0 and len(open_) - n >= s * s and tries < 20 * side * side:
        tries += 1
        x0, y0 = rng.randrange(side - s + 1), rng.randrange(side - s + 1)
        block = {(x0 + i, y0 + j) for i in range(s) for j in range(s)} & open_
        if len(open_) - len(block) >= n and block and connected_without(block):
            open_ -= block
    while len(open_) > n:
        cand = sorted(open_, key=lambda t: (len(nbrs(t)), rng.random()))
        cut = next(t for t in cand if connected_without({t}))
        open_.discard(cut)

    tiles = sorted(open_, key=lambda t: (t[1], t[0]))
    node = {t: i for i, t in enumerate(tiles)}
    snow = set(rng.sample(range(n), round(config.grid_snow * n)))
    graph: dict[int, dict[int, int]] = {i: {} for i in range(n)}
    for t in tiles:
        for p in nbrs(t):
            u, v = node[t], node[p]
            if u < v:
                _add_edge(graph, u, v, config.slow_ticks if (u in snow or v in snow) else 1)
    pos = [(x / (side - 1), y / (side - 1)) for x, y in tiles]

    corner = rng.choice([(0.0, 0.0), (1.0, 0.0), (0.0, 1.0), (1.0, 1.0)])
    elf_start = _nearest(pos, corner)
    a0 = rng.random() * 2 * math.pi
    goblin_starts: list[int] = []
    for i in range(config.n_goblins):
        a = a0 + 2 * math.pi * i / config.n_goblins
        taken = {elf_start, *goblin_starts}
        goblin_starts.append(_nearest(pos, (0.5 + 0.25 * math.cos(a), 0.5 + 0.25 * math.sin(a)),
                                      exclude=taken if len(taken) < n else ()))
    elf_starts = [elf_start] * config.n_elves
    return Scenario(graph=graph, gift_dests=_gift_dests(config, rng, elf_starts),
                    elf_starts=elf_starts, goblin_starts=goblin_starts, pos=pos)


def _nearest(pos, point, exclude=()) -> int:
    return min((i for i in range(len(pos)) if i not in exclude),
               key=lambda i: (math.dist(pos[i], point), i))


def _spatial_scenario(config: GameConfig) -> Scenario:
    rng = random.Random(config.seed)
    n = config.n_nodes
    pos = [(rng.random(), rng.random()) for _ in range(n)]
    edges = _knn_edges(pos, min(config.spatial_k, n - 1)) if n > 1 else set()
    if n > 1:
        _connect_components(pos, edges)

    # weight ~ road length: the median road costs the middle of [min_weight, max_weight]
    graph: dict[int, dict[int, int]] = {i: {} for i in range(n)}
    if edges:
        med = statistics.median(math.dist(pos[u], pos[v]) for u, v in edges)
        mid = (config.min_weight + config.max_weight) / 2
        for u, v in sorted(edges):
            w = round(math.dist(pos[u], pos[v]) / med * mid)
            _add_edge(graph, u, v, max(config.min_weight, min(config.max_weight, w)))

    # Starts: elves share the node nearest a seeded corner; goblins spread on a ring around the centre.
    corner = rng.choice([(0.0, 0.0), (1.0, 0.0), (0.0, 1.0), (1.0, 1.0)])
    elf_start = _nearest(pos, corner)
    elf_starts = [elf_start] * config.n_elves
    a0 = rng.random() * 2 * math.pi
    goblin_starts: list[int] = []
    for i in range(config.n_goblins):
        a = a0 + 2 * math.pi * i / config.n_goblins
        taken = {elf_start, *goblin_starts}                      # distinct nodes while any are left
        goblin_starts.append(_nearest(pos, (0.5 + 0.25 * math.cos(a), 0.5 + 0.25 * math.sin(a)),
                                      exclude=taken if len(taken) < n else ()))

    return Scenario(graph=graph, gift_dests=_gift_dests(config, rng, elf_starts),
                    elf_starts=elf_starts, goblin_starts=goblin_starts, pos=pos)
