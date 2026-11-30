"""L1 balance knobs. All game tuning lives here — nothing hardcoded in the engine.

See design/sleigh-and-seek-design.md section 2.9. The rules themselves are fixed (2026-11-25): roads are
dangerous (a goblin also catches an elf crossing it on a road), a catch takes the first gift of the
elf's carrying list, every game opens with the draft, and a late or broken reply makes the units stay.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class GameConfig:
    # --- unit counts ---
    n_elves: int = 1
    n_goblins: int = 2

    # --- goblin roadblocks (pre-game) ---
    n_roadblocks: int = 3

    # --- catch / destroy ---
    destroy_ticks: int = 3               # T: ticks a goblin spends destroying a taken gift

    # --- anti-camping (goblins) ---
    goblin_max_dwell: int = 3            # max consecutive stationary ticks; 0/None = unlimited

    # --- episode ---
    t_max: int = 200
    seed: int = 0

    # --- L3 bot protocol (JSON-over-stdio) ---
    tick_timeout_ms: int = 100          # per-tick decision deadline for a subprocess bot
    handshake_timeout_ms: int = 5000    # startup / pre-game deadline (a late reply: the units stay)

    # --- map generation (graph_gen) ---
    graph_kind: str = "er"               # "er": Erdos-Renyi — small-world, every node a few hops away at
                                         #   ANY size | "spatial": points in the unit square joined to their
                                         #   k nearest neighbours — diameter grows ~sqrt(n); use for big maps
    n_nodes: int = 12
    edge_prob: float = 0.35              # er only
    spatial_k: int = 4                   # spatial only: nearest neighbours per node (density)
    min_weight: int = 1
    max_weight: int = 4
    n_gifts: int = 5
    distinct_dests: bool = True          # each gift its own destination while there are nodes enough
                                         #   (False: drawn with replacement, so gifts may share one)

    # --- grid maps (graph_kind="grid": n_nodes open tiles of a square grid, 4-way moves) ---
    grid_walls: float = 0.0              # share of the grid's tiles that are walls (open tiles stay connected)
    grid_wall_size: int = 1              # walls come in size x size blocks
    grid_snow: float = 0.0               # share of open tiles that are snow: slow for everyone

    # --- slow tiles: a road touching one takes max(its weight, slow_ticks) ticks ---
    slow_ticks: int = 3
    n_slow_tiles: int = 0                # elf-placed slow tiles (draft only), slowing everyone; 0 = off
    slow_tiles_when: str = "starts"      # "loadout": before goblins choose starts/roadblocks (they see
                                         #   the tiles) | "starts": with the elf starts, after goblins

    def __post_init__(self) -> None:
        assert self.n_elves >= 1, "need at least one elf"
        assert self.n_goblins >= 1, "need at least one goblin"
        assert self.graph_kind in ("er", "spatial", "grid") and self.spatial_k >= 1
        assert 0 <= self.grid_walls < 1 and self.grid_wall_size >= 1 and 0 <= self.grid_snow <= 1
        assert self.slow_ticks >= 1 and self.n_slow_tiles >= 0
        assert self.slow_tiles_when in ("loadout", "starts")
        assert self.min_weight >= 1 and self.max_weight >= self.min_weight
        assert self.n_gifts >= 1
        assert self.destroy_ticks >= 1, "destroy_ticks < 1 has no meaning; a goblin sits >=1 tick"

    @property
    def dwell_unlimited(self) -> bool:
        return not self.goblin_max_dwell  # 0 or None
