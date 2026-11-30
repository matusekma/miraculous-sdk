"""L1 game engine — authoritative, pure, deterministic given the seed.

Public surface:
  new_game(config, scenario=None, assignment=None, loadout=None) -> GameState
  place_roadblocks(state, edges) -> bool          # validate (per-elf connectivity) + apply
  place_slow_tiles(state, nodes) -> bool          # elf-placed slow tiles (draft), validate + apply
  step(state, elf_actions, goblin_actions) -> (state, reward, done)
Draft pre-game validators (design 2.11): loadout_legal, starts_legal, roadblocks_connected.

Tick order (design 2.4 / 3): movement resolution -> catch check -> delivery check -> end check.
Actions are semantic node targets: an int neighbor to move to, or None to stay. Actions on a
mid-edge unit are ignored (movement is committed — no reversing, design 2.3).
"""
from __future__ import annotations

import random
from collections import deque
from fractions import Fraction
from typing import Optional

from .config import GameConfig
from .graph_gen import Scenario, generate_scenario
from .state import (
    CARRIED, DELIVERED, DESTROYED, DESTROYING,
    Elf, GameState, Gift, Goblin, Transit,
)


# --------------------------------------------------------------------------- #
# Setup
# --------------------------------------------------------------------------- #
def random_assignment(config: GameConfig, scenario: Scenario) -> dict[int, int]:
    """Seeded balanced round-robin over a shuffled gift order."""
    rng = random.Random((config.seed << 1) ^ 0x9E3779B1)
    order = sorted(scenario.gift_dests)
    rng.shuffle(order)
    return {gid: (i % config.n_elves) for i, gid in enumerate(order)}


def default_loadout(config: GameConfig, scenario: Scenario) -> dict[int, list[int]]:
    """The seeded random partition as a loadout (carry order = gift id): the draft's fallback for a
    missing or illegal elf loadout."""
    a = random_assignment(config, scenario)
    return {i: sorted(g for g, e in a.items() if e == i) for i in range(config.n_elves)}


def loadout_legal(config: GameConfig, scenario: Scenario, loadout) -> bool:
    """Draft loadout {elf_idx: [gid, ...]}: in-range distinct elves, every gift exactly once.
    List order is carry order (index 0 = taken first on a catch). Never raises on junk input."""
    try:
        elves = list(loadout)
        gids = [g for lst in loadout.values() for g in lst]
    except (TypeError, AttributeError):
        return False
    return (all(type(e) is int and 0 <= e < config.n_elves for e in elves)
            and all(type(g) is int for g in gids)
            and len(gids) == len(set(gids)) and set(gids) == set(scenario.gift_dests))


def starts_legal(graph: dict, nodes, count: int, banned=frozenset()) -> bool:
    """Draft starts: exactly `count` existing nodes (stacking allowed), none of them in `banned` (an
    elf may not start on a gift's destination)."""
    try:
        return len(nodes) == count and all(type(n) is int and n in graph and n not in banned for n in nodes)
    except TypeError:
        return False


def new_game(config: GameConfig, scenario: Optional[Scenario] = None,
             assignment: Optional[dict[int, int]] = None,
             loadout: Optional[dict[int, list[int]]] = None) -> GameState:
    """`loadout` (the draft's, pre-validated) sets both who carries each gift and the carry order;
    otherwise `assignment` (else the seeded random partition) does, carrying in gift-id order."""
    scenario = scenario or generate_scenario(config)
    if loadout is not None:
        assignment = {g: e for e, gids in loadout.items() for g in gids}
    elif assignment is None:
        assignment = random_assignment(config, scenario)
    rng = random.Random(config.seed ^ 0x51ED2701)

    gifts = {gid: Gift(gid=gid, dest=dest, owner=assignment[gid])
             for gid, dest in scenario.gift_dests.items()}
    elves = [Elf(idx=i, node=scenario.elf_starts[i],
                 carrying=(list(loadout.get(i, [])) if loadout is not None
                           else sorted(g for g, gf in gifts.items() if gf.owner == i)))
             for i in range(config.n_elves)]
    goblins = [Goblin(idx=i, node=scenario.goblin_starts[i]) for i in range(config.n_goblins)]

    goblin_order = list(range(config.n_goblins))
    rng.shuffle(goblin_order)

    state = GameState(
        graph=scenario.graph, roadblocks=set(), gifts=gifts,
        elves=elves, goblins=goblins, goblin_order=goblin_order,
        config=config, rng=rng, tick=0, score=0, done=False,
    )
    _deliver_initial(state)
    return state


def _deliver_initial(state: GameState) -> None:
    """A gift whose dest equals its owning elf's start is delivered at setup (design 2.7)."""
    for elf in state.elves:
        for gid in list(elf.carrying):
            if state.gifts[gid].dest == elf.node:
                _deliver(state, elf, gid)


# --------------------------------------------------------------------------- #
# Roadblocks (goblin pre-game)
# --------------------------------------------------------------------------- #
def _reachable_on_elf_edges(graph: dict, start: int, blocked: set) -> set:
    seen = {start}
    q = deque([start])
    while q:
        u = q.popleft()
        for v in graph.get(u, {}):
            if frozenset((u, v)) in blocked or v in seen:
                continue
            seen.add(v)
            q.append(v)
    return seen


def _roadblock_set(graph: dict, edges, limit: int) -> Optional[set]:
    """Shape check shared by both guards: at most `limit` distinct real edges. Returns the blocked
    set, or None if the placement is malformed (never raises on junk input)."""
    try:
        pairs = [(u, v) for u, v in edges]      # materialize: caller may pass a one-shot generator
        if len(pairs) > limit or any(type(u) is not int or type(v) is not int     # not 1.0 or true
                                     or graph.get(u, {}).get(v) is None for u, v in pairs):
            return None
    except (TypeError, ValueError):
        return None
    blocked = {frozenset(p) for p in pairs}
    return blocked if len(blocked) == len(pairs) else None    # duplicate edge


def roadblocks_connected(graph: dict, edges, limit: int) -> bool:
    """Draft guard (design 2.11): goblins place roadblocks BEFORE elves pick starts, so legal iff
    the graph minus the roadblocks stays connected — any start then reaches every destination,
    and a rejection reveals nothing about the hidden destinations."""
    blocked = _roadblock_set(graph, edges, limit)
    if blocked is None:
        return False
    return len(_reachable_on_elf_edges(graph, next(iter(graph)), blocked)) == len(graph)


def roadblocks_legal(state: GameState, edges) -> bool:
    """Legal iff at most n_roadblocks distinct real edges and, per elf, every owned gift dest stays
    reachable from that elf's start on elf-usable edges (design 2.2)."""
    blocked = _roadblock_set(state.graph, edges, state.config.n_roadblocks)
    if blocked is None:
        return False
    for elf in state.elves:
        reach = _reachable_on_elf_edges(state.graph, elf.node, blocked)
        for gift in state.gifts_of(elf.idx):
            if gift.status == CARRIED and gift.dest not in reach:
                return False
    return True


def slow_tiles_legal(graph: dict, nodes, limit: int) -> bool:
    """At most `limit` distinct existing nodes. Never raises on junk input."""
    try:
        nodes = list(nodes)
        return (len(nodes) <= limit and len(set(nodes)) == len(nodes)
                and all(type(x) is int and x in graph for x in nodes))
    except TypeError:
        return False


def place_slow_tiles(state: GameState, nodes) -> bool:
    """Elf-placed slow tiles (draft): a road touching one takes max(its weight, slow_ticks) ticks, for
    everyone: the state gets its own reweighted copy of the graph (the scenario's stays as generated).
    Returns False (nothing placed) if illegal."""
    if not slow_tiles_legal(state.graph, nodes, state.config.n_slow_tiles):
        return False
    tiles = frozenset(nodes)
    state.slow_tiles = tiles
    slow = state.config.slow_ticks
    state.graph = {u: {v: (max(w, slow) if (u in tiles or v in tiles) else w) for v, w in nb.items()}
                   for u, nb in state.graph.items()}
    return True


def place_roadblocks(state: GameState, edges) -> bool:
    """Validate + apply. Returns False and leaves state untouched if illegal."""
    try:
        edges = list(edges)                   # materialize before the double pass below
    except TypeError:
        return False
    if not roadblocks_legal(state, edges):
        return False
    for u, v in edges:
        state.roadblocks.add(frozenset((u, v)))
    return True


# --------------------------------------------------------------------------- #
# Step
# --------------------------------------------------------------------------- #
def _resolve_move(unit, action: Optional[int], neighbors: dict[int, int], *, allow_stay: bool,
                  forced_move: bool):
    """Mutate `unit` for this tick. Returns (start_node, arrive_node, moved).

    - mid-edge unit: advance progress; arrive if complete. `action` ignored.
    - on-node unit: move to `action` if it's an open neighbor; else stay.
    - forced_move (anti-camp): if the chosen action would be a stay, pick the lowest-index
      open neighbor instead.
    """
    if unit.transit is not None:                       # committed mid-edge
        t = unit.transit
        t.progress += 1
        if t.progress >= t.weight:
            unit.node, unit.transit = t.to, None
            return None, t.to, True
        return None, None, True

    start = unit.node
    want_move = action is not None and action in neighbors
    if not want_move and forced_move and neighbors:
        action = min(neighbors)                        # deterministic forced move
        want_move = True
    if not want_move:                                  # stay (or no legal move)
        return start, start, False

    w = neighbors[action]
    if w <= 1:                                         # weight-1 edge: depart + arrive same tick
        unit.node = action
        return start, action, True
    unit.node, unit.transit = None, Transit(frm=start, to=action, progress=1, weight=w)
    return start, None, True


def _select_gift(state: GameState, elf: Elf) -> Optional[int]:
    """A catch takes the first gift of the elf's carrying list (None: it carries nothing)."""
    return elf.carrying[0] if elf.carrying else None


def _deliver(state: GameState, elf: Elf, gid: int) -> None:
    state.gifts[gid].status = DELIVERED
    elf.carrying.remove(gid)
    state.score += 1


def _tr_tuple(unit):
    t = unit.transit
    return None if t is None else (t.frm, t.to, t.progress, t.weight)


def _edge_segment(pre_node, pre_tr, post_node, post_tr, graph):
    """The unit's motion along one edge this tick, as start/end positions measured from the edge's
    MIN endpoint. Returns (edge_frozenset, prev_pos, new_pos) or None if it stayed on a node.
    Covers departing, continuing, arriving (mid-edge), and weight-1 node->node hops."""
    if post_tr is not None:                          # ended mid-edge (departed or continuing)
        frm, to, prog, w = post_tr
        prev_from_frm = pre_tr[2] if pre_tr is not None else 0
        new_from_frm = prog
    elif pre_tr is not None:                         # arrived on a node from mid-edge
        frm, to, prog, w = pre_tr
        prev_from_frm, new_from_frm = prog, w
    elif pre_node is not None and post_node is not None and pre_node != post_node:
        frm, to = pre_node, post_node                # weight-1 node->node hop
        w = graph[frm][to]
        prev_from_frm, new_from_frm = 0, w
    else:
        return None                                  # stayed on a node
    a = min(frm, to)
    # as a share of the road, so units crossing at different speeds (goblin-only slow tiles) compare
    conv = (lambda p: Fraction(p, w)) if frm == a else (lambda p: 1 - Fraction(p, w))
    return frozenset((frm, to)), conv(prev_from_frm), conv(new_from_frm)


def step(state: GameState, elf_actions, goblin_actions):
    """Advance one tick. `elf_actions`/`goblin_actions` are lists of node targets or None.
    Returns (state, reward, done). Reward = gifts delivered this tick (Elf-side signal)."""
    if state.done:
        return state, 0, True
    cfg: GameConfig = state.config
    score_before = state.score

    occ: dict = {}   # unit id (('e',i)/('g',i)) -> set of nodes occupied this tick
    mv: dict = {}    # unit id -> (start_node, arrive_node) this tick, for node-swap detection
    seg: dict = {}   # unit id -> (edge, prev_pos, new_pos) this tick, for edge-crossing detection
    # Goblins already destroying at tick START (from a prior catch), on a node. A goblin caught THIS
    # tick is not in this set, so its destroy timer only starts counting down next tick (design 2.5:
    # it sits for T *subsequent* ticks); nor is one still walking its road after a catch on it (2b):
    # its T ticks start once it has arrived.
    was_destroying = {gi for gi, g in enumerate(state.goblins) if g.destroying and g.transit is None}

    # --- 1. Movement resolution --------------------------------------------
    # Goblins currently destroying spend the tick pinned + inert (occupy nothing for catch); one that
    # caught on a road walks the rest of it first, just as inert.
    for gi, g in enumerate(state.goblins):
        if g.destroying:
            if g.transit is not None:
                _resolve_move(g, None, {}, allow_stay=True, forced_move=False)
            occ[("g", gi)] = set()
            mv[("g", gi)] = (None, None)
            seg[("g", gi)] = None
            continue
        pre_node, pre_tr = g.node, _tr_tuple(g)
        forced = (not cfg.dwell_unlimited) and g.on_node and g.dwell >= cfg.goblin_max_dwell
        action = goblin_actions[gi] if gi < len(goblin_actions) else None
        s, a, moved = _resolve_move(g, action, state.goblin_neighbors(g.node) if g.on_node else {},
                                    allow_stay=True, forced_move=forced)
        occ[("g", gi)] = {x for x in (s, a) if x is not None}
        mv[("g", gi)] = (s, a)
        seg[("g", gi)] = _edge_segment(pre_node, pre_tr, g.node, _tr_tuple(g), state.graph)
        if g.on_node or g.transit is not None:
            g.dwell = 0 if moved else g.dwell + 1

    for ei, e in enumerate(state.elves):
        pre_node, pre_tr = e.node, _tr_tuple(e)
        action = elf_actions[ei] if ei < len(elf_actions) else None
        s, a, _ = _resolve_move(e, action, state.elf_neighbors(e.node) if e.on_node else {},
                                allow_stay=True, forced_move=False)
        occ[("e", ei)] = {x for x in (s, a) if x is not None}
        mv[("e", ei)] = (s, a)
        seg[("e", ei)] = _edge_segment(pre_node, pre_tr, e.node, _tr_tuple(e), state.graph)

    caught: set = set()                              # goblins that took a gift this tick (>=1 max)

    # --- 2. Node catch (seeded goblin order; one gift per goblin per tick) --
    for gi in state.goblin_order:
        g = state.goblins[gi]
        if g.destroying or not occ[("g", gi)]:
            continue
        gs, ga = mv[("g", gi)]
        for ei, e in enumerate(state.elves):
            shared = occ[("g", gi)] & occ[("e", ei)]
            if not shared:
                continue
            # A pure edge-crossing, the goblin and elf traversing the SAME edge in OPPOSITE directions
            # this tick, isn't a node catch, even on a weight-1 edge (both movers occupy both
            # endpoints): it is an edge catch, below.
            es, ea = mv[("e", ei)]
            if None not in (gs, ga, es, ea) and gs == ea and ga == es and gs != ga:
                continue
            gid = _select_gift(state, e)
            if gid is None:
                continue                                # elf empty: no catch effect, no destroy
            catch_node = min(shared)
            e.carrying.remove(gid)
            state.gifts[gid].status = DESTROYING
            g.node, g.transit = catch_node, None        # pin goblin at the catch node
            g.destroy_timer = cfg.destroy_ticks
            g.destroying_gift = gid
            g.dwell = 0
            caught.add(gi)
            break                                       # this goblin took its one gift

    # --- 2b. Edge catch: roads are dangerous, but only where paths CROSS.
    # Equal speed => a goblin can only cross an elf by travelling the SAME edge in the OPPOSITE
    # direction. A catch happens when they meet (same spot, same tick) or swap places between ticks
    # (they pass through each other) — including the weight-1 node-swap. Same-direction co-travel
    # never crosses. One gift per goblin per tick (skip any goblin that already node-caught).
    for gi in state.goblin_order:
        if gi in caught:
            continue
        g = state.goblins[gi]
        sg = seg[("g", gi)]
        if g.destroying or sg is None:
            continue
        edge_g, pg, ng = sg
        for e in state.elves:
            se = seg[("e", state.elves.index(e))]
            if se is None or se[0] != edge_g:
                continue
            _, pe, ne = se
            if (ng - pg) * (ne - pe) < 0 and (pg - pe) * (ng - ne) <= 0:   # opposite + crossed
                gid = _select_gift(state, e)
                if gid is None:
                    continue
                e.carrying.remove(gid)
                state.gifts[gid].status = DESTROYING
                # mid-road: it walks the rest of the road (inert), then destroys at its end
                g.destroy_timer = cfg.destroy_ticks
                g.destroying_gift = gid
                g.dwell = 0
                caught.add(gi)
                break

    # --- 3. Delivery check (owning elf ARRIVES at a dest) -------------------
    for ei, e in enumerate(state.elves):
        arrive = next((x for x in occ[("e", ei)] if x == e.node), None) if e.on_node else None
        if arrive is None:
            continue
        for gid in list(e.carrying):
            if state.gifts[gid].dest == arrive:
                _deliver(state, e, gid)

    # --- 4. Destroy timers + end check -------------------------------------
    for gi in was_destroying:
        g = state.goblins[gi]
        g.destroy_timer -= 1
        if g.destroy_timer == 0:
            state.gifts[g.destroying_gift].status = DESTROYED
            g.destroying_gift = None
            g.dwell = 0

    state.tick += 1
    if state.tick >= cfg.t_max or state.in_play_count() == 0:
        state.done = True
    return state, state.score - score_before, state.done


# --------------------------------------------------------------------------- #
# Self-check (design build-order step 1): scripted deterministic match.
# --------------------------------------------------------------------------- #
def demo() -> None:
    """Tiny hand-built graph, run a scripted match to a known outcome. `python -m game.engine`."""
    # square: 0-1-2-3-0, all weight 1; a gift at node 2 owned by the one elf.
    graph = {0: {1: 1, 3: 1}, 1: {0: 1, 2: 1}, 2: {1: 1, 3: 1}, 3: {2: 1, 0: 1}}
    scenario = Scenario(graph=graph, gift_dests={0: 2}, elf_starts=[0], goblin_starts=[2])
    cfg = GameConfig(n_elves=1, n_goblins=1, n_roadblocks=0, t_max=10, n_nodes=4, n_gifts=1)
    st = new_game(cfg, scenario=scenario, assignment={0: 0})

    # Elf walks 0 -> 1 -> 2 (delivers). Goblin sits at 2 (weight-1 square, will it catch?).
    # Goblin stays at 2; elf arrives at 2 on tick 2 -> caught before delivery? Both occupy 2.
    _, _, _ = step(st, elf_actions=[1], goblin_actions=[None])   # elf 0->1 ; goblin stays 2
    assert st.elves[0].node == 1, st.elves[0]
    _, _, done = step(st, elf_actions=[2], goblin_actions=[None])  # elf 1->2 meets goblin@2
    # Elf and goblin share node 2 this tick -> catch happens, gift taken, NOT delivered.
    assert st.gifts[0].status == DESTROYING, st.gifts[0]
    assert st.score == 0, st.score
    assert st.goblins[0].destroying, st.goblins[0]
    print("demo OK: catch-on-arrival beat delivery; gift taken, score", st.score)


if __name__ == "__main__":
    demo()
