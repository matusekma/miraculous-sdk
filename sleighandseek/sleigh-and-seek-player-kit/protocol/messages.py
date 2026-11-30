"""L3 wire messages + human-readable per-side views (JSON-safe dicts).

These are language-neutral: a bot in any language reads these dicts and replies with an action
dict. Full vision (design 2.6): every view lists all unit positions, roadblocks, timers. Hidden
from the Goblin view: gift destinations, and the elves' loadout (gift owners and per-elf carry counts,
design 2.11).
"""
from __future__ import annotations

from game.graph_gen import Scenario
from game.state import GameState


def _transit(u):
    t = u.transit
    return None if t is None else {"frm": t.frm, "to": t.to, "progress": t.progress, "weight": t.weight}


def static_view(config, scenario: Scenario, side: str, assignment: dict | None) -> dict:
    """Sent once at handshake. Includes the static graph so per-tick messages stay small.
    The starts are not chosen yet (null): the draft views reveal them. Fixed rules (road catches, the
    draft, slow tiles slowing everyone) aren't sent: SPEC.md and RULES.md state them."""
    v = {
        "side": side,
        "t_max": config.t_max,
        "n_nodes": config.n_nodes,
        "destroy_ticks": config.destroy_ticks,
        "goblin_max_dwell": config.goblin_max_dwell,
        "n_roadblocks": config.n_roadblocks,
        "graph": {str(u): {str(v): w for v, w in nbrs.items()}
                  for u, nbrs in scenario.graph.items()},
        "my_units": (list(range(config.n_elves)) if side == "elf"
                     else list(range(config.n_goblins))),
        "elf_starts": None,
        "goblin_starts": None,
    }
    if config.n_slow_tiles:                 # elf-placed slow tiles are on (absent otherwise)
        v.update(slow_ticks=config.slow_ticks, n_slow_tiles=config.n_slow_tiles,
                 slow_tiles_when=config.slow_tiles_when)
    if side == "elf":
        v["gift_dests"] = {str(g): d for g, d in scenario.gift_dests.items()}
        if assignment is not None:
            v["gift_owner"] = {str(g): e for g, e in assignment.items()}
    return v


def _loadout_hidden(state: GameState, side: str) -> bool:
    return side == "goblin"


def _units_public(state: GameState, hide_loadout: bool = False) -> tuple[list, list]:
    elves = [{"idx": e.idx, "node": e.node, "transit": _transit(e)} for e in state.elves]
    if not hide_loadout:
        for d, e in zip(elves, state.elves):
            d["carry_count"] = len(e.carrying)
    goblins = [{"idx": g.idx, "node": g.node, "transit": _transit(g),
                "destroy_timer": g.destroy_timer, "dwell": g.dwell} for g in state.goblins]
    return elves, goblins


def _legal_targets(state: GameState, side: str, unit) -> list:
    if not unit.on_node:
        return []                       # committed mid-edge: no choice this tick
    nbrs = (state.elf_neighbors(unit.node) if side == "elf"
            else state.goblin_neighbors(unit.node))
    return sorted(nbrs)


def obs_view(state: GameState, side: str) -> dict:
    hidden = _loadout_hidden(state, side)
    elves, goblins = _units_public(state, hide_loadout=hidden)
    units = state.elves if side == "elf" else state.goblins
    view = {
        "tick": state.tick,
        "roadblocks": sorted(sorted(e) for e in state.roadblocks),
        "elves": elves,
        "goblins": goblins,
        "score": state.score,
        "my": [{"idx": u.idx, "node": u.node, "transit": _transit(u),
                "legal_targets": _legal_targets(state, side, u)} for u in units],
    }
    if state.config.n_slow_tiles:
        view["slow_tiles"] = sorted(state.slow_tiles)
    if side == "elf":
        view["gifts"] = [{"gid": g.gid, "dest": g.dest, "owner": g.owner, "status": g.status}
                         for g in state.gifts.values()]
        view["carrying"] = {e.idx: list(e.carrying) for e in state.elves}
    else:
        view["gifts"] = [{"gid": g.gid, "status": g.status} if hidden          # NO dest, NO owner
                         else {"gid": g.gid, "owner": g.owner, "status": g.status}  # NO dest
                         for g in state.gifts.values()]
    return view


# --------------------------------------------------------------------------- #
# pre-game views
# --------------------------------------------------------------------------- #
def assign_view(config, scenario: Scenario) -> dict:
    """Elf side: the draft's "loadout" phase."""
    return {"gift_ids": sorted(scenario.gift_dests), "n_elves": config.n_elves}


def _early_slow(config, slow) -> dict:
    """Slow tiles placed with the loadout are public from the next draft step on."""
    on = config.n_slow_tiles and config.slow_tiles_when == "loadout"
    return {"slow_tiles": sorted(slow or [])} if on else {}


def goblin_setup_view(config, scenario: Scenario, slow=None) -> dict:
    """Draft phase 2 (goblin): blind to the loadout and destinations; only counts are public."""
    return {"n_goblins": config.n_goblins, "n_roadblocks": config.n_roadblocks,
            "n_elves": config.n_elves, "n_gifts": len(scenario.gift_dests),
            "default_starts": list(scenario.goblin_starts), **_early_slow(config, slow)}


def elf_starts_view(config, scenario: Scenario, loadout: dict, goblin_starts, roadblocks, slow=None) -> dict:
    """Draft phase 3 (elf): sees the goblins' committed starts + roadblocks, and its own loadout."""
    return {"goblin_starts": list(goblin_starts),
            "roadblocks": sorted(sorted(e) for e in roadblocks),
            "carrying": {e: list(gids) for e, gids in loadout.items()},
            "n_elves": config.n_elves,
            "default_starts": list(scenario.elf_starts), **_early_slow(config, slow)}


def slow_tiles_view(config, loadout: dict, goblin_starts=None, roadblocks=None, elf_starts=None) -> dict:
    """Elf, draft (n_slow_tiles > 0): where to put its slow tiles. Placed with the loadout it knows
    only its loadout; placed with the starts it also sees the goblins' starts and roadblocks."""
    v = {"n_slow_tiles": config.n_slow_tiles, "slow_ticks": config.slow_ticks,
         "n_elves": config.n_elves, "n_goblins": config.n_goblins,
         "carrying": {e: list(gids) for e, gids in loadout.items()}}
    if goblin_starts is not None:
        v.update(goblin_starts=list(goblin_starts), roadblocks=sorted(sorted(e) for e in roadblocks),
                 elf_starts=list(elf_starts))
    return v


def result_view(state: GameState) -> dict:
    delivered = sum(1 for g in state.gifts.values() if g.status == "delivered")
    destroyed = sum(1 for g in state.gifts.values() if g.status == "destroyed")
    return {"score": state.score, "delivered": delivered, "destroyed": destroyed,
            "ticks": state.tick, "n_gifts": len(state.gifts)}


def static_from_state(state: GameState, side: str) -> dict:
    """Reconstruct the handshake static view from a live GameState (for in-engine actors that
    want to reuse the JSON-based decision functions instead of the wire protocol)."""
    cfg = state.config
    v = {
        "side": side,
        "t_max": cfg.t_max,
        "n_nodes": cfg.n_nodes,
        "destroy_ticks": cfg.destroy_ticks,
        "goblin_max_dwell": cfg.goblin_max_dwell,
        "n_roadblocks": cfg.n_roadblocks,
        "graph": {str(u): {str(v): w for v, w in nbrs.items()}
                  for u, nbrs in state.graph.items()},
        "my_units": ([e.idx for e in state.elves] if side == "elf"
                     else [g.idx for g in state.goblins]),
    }
    if side == "elf":
        v["gift_dests"] = {str(g.gid): g.dest for g in state.gifts.values()}
        v["gift_owner"] = {str(g.gid): g.owner for g in state.gifts.values()}
    return v
