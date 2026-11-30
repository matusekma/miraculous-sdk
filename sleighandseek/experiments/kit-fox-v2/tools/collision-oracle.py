"""Generate one-step collision fixtures with the official engine, without editing it."""
import copy
from dataclasses import asdict
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'sleigh-and-seek-player-kit'))
from game.config import GameConfig
from game.engine import step, _resolve_move
from game.state import Elf, Goblin, Gift, GameState, Transit

GRAPH = {0: {1: 1, 2: 8}, 1: {0: 1, 2: 3}, 2: {0: 8, 1: 3}, 3: {}}
CFG = GameConfig(n_elves=1,n_goblins=1,n_nodes=4,n_gifts=2,n_roadblocks=0,t_max=100,destroy_ticks=3,goblin_max_dwell=3)
positions = [(u,None) for u in (0,1,2)]
for u in GRAPH:
    for v,w in GRAPH[u].items():
        positions.extend((None,Transit(u,v,p,w)) for p in range(1,w))


def position(unit):
    return dict(idx=unit.idx,node=unit.node,transit=asdict(unit.transit) if unit.transit else None)


fixtures = []
for en,et in positions:
    for gn,gt in positions:
        for em in [None,*GRAPH.get(en,{})]:
            for gm in [None,*GRAPH.get(gn,{})]:
                for dwell in (0,3):
                    e = Elf(0,en,copy.deepcopy(et),[0,1])
                    g = Goblin(0,gn,copy.deepcopy(gt),dwell=dwell)
                    before = [position(e),position(g)]
                    e_after,g_after = copy.deepcopy(e),copy.deepcopy(g)
                    _resolve_move(e_after,em,GRAPH.get(en,{}),allow_stay=True,forced_move=False)
                    _resolve_move(g_after,gm,GRAPH.get(gn,{}),allow_stay=True,forced_move=dwell>=3)
                    state = GameState(GRAPH,set(),{0:Gift(0,3,0),1:Gift(1,3,0)},[e],[g],[0],CFG)
                    step(state,[em],[gm])
                    fixtures.append([*before,position(e_after),position(g_after),g.destroy_timer>0])
# Catch-before-delivery and multi-catch regressions through the actual step function.
cfg = GameConfig(n_elves=1,n_goblins=2,n_nodes=4,n_gifts=3,n_roadblocks=0,t_max=100)
state = GameState(GRAPH,set(),{i:Gift(i,[3,1,2][i],0) for i in range(3)},[Elf(0,0,carrying=[0,1,2])],[Goblin(0,1),Goblin(1,1)],[0,1],cfg)
step(state,[1],[None,None])
assert state.score == 0 and state.elves[0].carrying == [2], 'two catches consume armor AND arriving gift'
state = GameState(GRAPH,set(),{0:Gift(0,3,0),1:Gift(1,1,0)},[Elf(0,0,carrying=[0,1])],[Goblin(0,1)],[0],CFG)
step(state,[1],[None])
assert state.score == 1 and state.elves[0].carrying == [], 'one armor gift buys one delivery'
print(json.dumps(fixtures,separators=(',',':')))
