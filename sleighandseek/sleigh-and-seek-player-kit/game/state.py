"""L1 game state — pure data, no IO, no RL.

Location model (drives the catch rule, design 2.4):
  - A unit is EITHER on a node (`node = x`, `transit = None`)
  - OR mid-edge (`node = None`, `transit = Transit(frm, to, progress, weight)`, 1 <= progress < weight).
On the tick a unit departs node u toward v it still "starts" on u; on the tick it arrives it lands on v.
A unit's node-occupancy for a tick = {start_node, arrive_node} minus None (see engine.step).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

# gift lifecycle
CARRIED = "carried"        # in an elf's sleigh, in play
DELIVERED = "delivered"    # reached its dest (+1 point)
DESTROYING = "destroying"  # taken by a goblin, being destroyed
DESTROYED = "destroyed"    # destruction finished, lost for good


@dataclass
class Transit:
    frm: int
    to: int
    progress: int   # ticks already spent on this edge (1..weight-1 while mid-edge)
    weight: int


@dataclass
class Gift:
    gid: int
    dest: int
    owner: int                 # index of the elf that carries/delivers it
    status: str = CARRIED


@dataclass
class Elf:
    idx: int
    node: Optional[int]
    transit: Optional[Transit] = None
    carrying: list[int] = field(default_factory=list)   # ordered gift ids; carrying[0] = "top of list"

    @property
    def on_node(self) -> bool:
        return self.node is not None


@dataclass
class Goblin:
    idx: int
    node: Optional[int]
    transit: Optional[Transit] = None
    destroy_timer: int = 0             # >0 while destroying a gift (pinned + inert for catch)
    destroying_gift: Optional[int] = None
    dwell: int = 0                     # consecutive stationary ticks (anti-camp), frozen while destroying

    @property
    def on_node(self) -> bool:
        return self.node is not None

    @property
    def destroying(self) -> bool:
        return self.destroy_timer > 0


@dataclass
class GameState:
    graph: dict[int, dict[int, int]]           # adjacency: node -> {neighbor: weight}, undirected
    roadblocks: set                            # frozenset({u,v}) edges deleted FOR ELVES ONLY
    gifts: dict[int, Gift]
    elves: list[Elf]
    goblins: list[Goblin]
    goblin_order: list[int]                    # seeded deterministic catch-processing order
    config: "object"                           # GameConfig (avoid import cycle in annotations)
    rng: "object" = None                       # seeded random.Random (it shuffled goblin_order)
    tick: int = 0
    score: int = 0                             # delivered count
    done: bool = False
    slow_tiles: frozenset = frozenset()        # elf-placed slow tiles (config.n_slow_tiles), in graph's weights

    # --- edge helpers ---
    def edge_weight(self, u: int, v: int) -> Optional[int]:
        return self.graph.get(u, {}).get(v)

    def is_blocked_for_elf(self, u: int, v: int) -> bool:
        return frozenset((u, v)) in self.roadblocks

    def elf_neighbors(self, node: int) -> dict[int, int]:
        """Open neighbors for an elf: adjacency minus roadblocked edges."""
        return {v: w for v, w in self.graph.get(node, {}).items()
                if not self.is_blocked_for_elf(node, v)}

    def goblin_neighbors(self, node: int) -> dict[int, int]:
        """Goblins ignore roadblocks."""
        return dict(self.graph.get(node, {}))

    # --- gift helpers ---
    def gifts_of(self, elf_idx: int) -> list[Gift]:
        return [g for g in self.gifts.values() if g.owner == elf_idx]

    def in_play_count(self) -> int:
        """Gifts neither delivered nor destroyed (still carried or being destroyed)."""
        return sum(1 for g in self.gifts.values() if g.status in (CARRIED, DESTROYING))
