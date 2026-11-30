"""L3 game loop: drive the pure L1 engine with two Policy objects (in-process or subprocess).
Reused by L4 match.py (role-swap). With record=True it also returns the game's full log: the map,
gifts and roadblocks, then every tick's state and the moves both sides sent (the web replay viewer
plays it; players download it).
"""
from __future__ import annotations

import dataclasses
from typing import Optional

from game.config import GameConfig
from game.engine import (
    default_loadout, loadout_legal, new_game, place_roadblocks, place_slow_tiles, roadblocks_connected,
    slow_tiles_legal, starts_legal, step,
)
from game.graph_gen import Scenario, generate_scenario
from . import messages as msg


class Forfeit(Exception):
    """Raised by a policy whose bot died or broke the protocol badly (protocol/runner.py)."""
    def __init__(self, side: str, reason: str):
        super().__init__(f"{side} forfeits: {reason}")
        self.side, self.reason = side, reason


def setup_game(config: GameConfig, elf_policy, goblin_policy, scenario: Scenario):
    """Handshake both sides, then run the pre-game, the draft: elf loadout -> goblin starts +
    roadblocks -> elf starts (design 2.11). Returns (state, forfeit_side).
    Bots are started (reset) BEFORE any pre-game request, so a subprocess can answer them.
    """
    try:
        elf_policy.reset(msg.static_view(config, scenario, "elf", None))
        goblin_policy.reset(msg.static_view(config, scenario, "goblin", None))
    except Forfeit as f:                         # a bot died or broke the protocol at the handshake
        return new_game(config, scenario=scenario), f.side
    return _draft(config, scenario, elf_policy, goblin_policy)


def _draft(config: GameConfig, scenario: Scenario, elf_policy, goblin_policy):
    """Draft pre-game. Each side commits in turn and sees the other's earlier commits — except the
    loadout, which goblins never see. A late/illegal choice falls back to the map default (seeded
    loadout, generated starts, no roadblocks), mirroring the roadblock-rejection rule."""
    loadout = default_loadout(config, scenario)
    gob_starts, elf_starts, edges, slow = list(scenario.goblin_starts), list(scenario.elf_starts), [], []
    forfeit_side = None

    def ask_slow(view):             # elf-placed slow tiles; an illegal choice (or a bot without it) = none
        ask = getattr(elf_policy, "place_slow_tiles", None)
        choice = ask(view) if ask else []
        return list(choice) if slow_tiles_legal(scenario.graph, choice, config.n_slow_tiles) else []
    try:
        choice = elf_policy.choose_loadout(msg.assign_view(config, scenario))
        if loadout_legal(config, scenario, choice):
            loadout = {e: list(gids) for e, gids in choice.items()}
        if config.n_slow_tiles and config.slow_tiles_when == "loadout":
            slow = ask_slow(msg.slow_tiles_view(config, loadout))

        setup = goblin_policy.goblin_setup(msg.goblin_setup_view(config, scenario, slow))
        setup = setup if isinstance(setup, dict) else {}
        if starts_legal(scenario.graph, setup.get("starts"), config.n_goblins):
            gob_starts = list(setup["starts"])
        if roadblocks_connected(scenario.graph, setup.get("roadblocks") or [], config.n_roadblocks):
            edges = [tuple(e) for e in setup.get("roadblocks") or []]

        choice = elf_policy.choose_elf_starts(
            msg.elf_starts_view(config, scenario, loadout, gob_starts, edges, slow))
        if starts_legal(scenario.graph, choice, config.n_elves, set(scenario.gift_dests.values())):   # no dest
            elf_starts = list(choice)
        if config.n_slow_tiles and config.slow_tiles_when == "starts":
            slow = ask_slow(msg.slow_tiles_view(config, loadout, gob_starts, edges, elf_starts))
    except Forfeit as f:
        forfeit_side = f.side

    drafted = dataclasses.replace(scenario, elf_starts=elf_starts, goblin_starts=gob_starts)
    state = new_game(config, scenario=drafted, loadout=loadout)
    place_roadblocks(state, edges)               # always legal: the elf graph stays connected
    if slow:
        place_slow_tiles(state, slow)            # pre-validated
    return state, forfeit_side


def _transit(u):
    t = u.transit
    return None if t is None else {"to": t.to, "progress": t.progress, "weight": t.weight}


def snapshot(state) -> dict:
    """Every unit's position and every gift's status after a tick: one frame of the log."""
    return {
        "tick": state.tick,
        "elves": [{"node": e.node, "transit": _transit(e), "carrying": list(e.carrying)} for e in state.elves],
        "goblins": [{"node": g.node, "transit": _transit(g), "destroy_timer": g.destroy_timer,
                     "destroying_gift": g.destroying_gift} for g in state.goblins],
        "gift_status": {g.gid: g.status for g in state.gifts.values()},
        "score": state.score,
    }


def play_game(config: GameConfig, elf_policy, goblin_policy,
              scenario: Optional[Scenario] = None, seed: Optional[int] = None, record: bool = True,
              on_tick=None):
    """Run one full game. Returns (result, log): the log (record=True, else None) is the static map
    plus frames[0] = the state after the pre-game and one frame per tick with the moves that led to
    it; its "result" is the result. on_tick(tick), if given, after every tick: progress for a monitor."""
    if seed is not None:
        config = dataclasses.replace(config, seed=seed)
    try:                                          # whatever happens, no bot process outlives its game
        scenario = scenario or generate_scenario(config)
        state, forfeit_side = setup_game(config, elf_policy, goblin_policy, scenario)

        frames = [snapshot(state)] if record else None
        while forfeit_side is None and not state.done:
            try:
                emoves = elf_policy.act(msg.obs_view(state, "elf"))
                gmoves = goblin_policy.act(msg.obs_view(state, "goblin"))
            except Forfeit as f:
                forfeit_side = f.side
                break
            step(state, emoves, gmoves)
            if record:
                frames.append({**snapshot(state), "moves": {"elf": emoves, "goblin": gmoves}})
            if on_tick:
                on_tick(state.tick)

        result = msg.result_view(state)
        result["forfeit"] = forfeit_side          # an elf forfeit keeps the gifts delivered before it
        if forfeit_side == "goblin":              # goblin forfeit: every gift not destroyed counts
            result["score"] = result["n_gifts"] - result["destroyed"]
        for p in (elf_policy, goblin_policy):
            p.game_over(result)
    finally:
        try:
            elf_policy.close()
        finally:
            goblin_policy.close()
    if forfeit_side:                              # why, for the organizers' logs (not sent to the bots)
        p = elf_policy if forfeit_side == "elf" else goblin_policy
        result["forfeit_reason"] = getattr(p, "forfeited", None)
        tail = p.stderr_tail() if hasattr(p, "stderr_tail") else []
        if tail:
            result["forfeit_stderr"] = tail
    if not record:
        return result, None
    return result, {
        "config": dataclasses.asdict(config),
        "seed": config.seed,
        "n_nodes": config.n_nodes,
        "pos": scenario.pos,               # [[x, y], ...] in [0,1]^2 for spatial maps, else null
        "graph": {str(u): {str(v): w for v, w in nbrs.items()} for u, nbrs in state.graph.items()},
        "roadblocks": sorted(sorted(e) for e in state.roadblocks),
        "gifts": [{"gid": g.gid, "dest": g.dest, "owner": g.owner} for g in state.gifts.values()],
        "n_elves": config.n_elves,
        "n_goblins": config.n_goblins,
        "frames": frames,
        "result": result,
    }
