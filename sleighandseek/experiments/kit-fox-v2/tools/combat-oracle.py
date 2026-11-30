"""Randomized differential fixtures for the local simulator using the unchanged engine."""
import dataclasses
import json
import random
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[3]/'sleigh-and-seek-player-kit'))
from game.config import GameConfig
from game.engine import step
from game.state import Elf,Goblin,Gift,Transit,GameState,CARRIED,DESTROYING
rng=random.Random(84721)
graph={0:{1:1,2:8},1:{0:1,2:3,3:2},2:{0:8,1:3,3:1},3:{1:2,2:1}}
positions=[(n,None) for n in graph]
for u,nb in graph.items():
    for v,w in nb.items():
        positions.extend((None,(u,v,p,w)) for p in range(1,w))

def unit(p):
    return dict(idx=p.idx,node=p.node,transit=dataclasses.asdict(p.transit) if p.transit else None)
def snapshot(s):
    return dict(elves=[dict(**unit(e),carrying=e.carrying[:]) for e in s.elves],goblins=[dict(**unit(g),destroy_timer=g.destroy_timer,dwell=g.dwell) for g in s.goblins],delivered=[],lost=[])

out=[]
for case in range(1200):
    elves=[];goblins=[];gifts={};dests={};gid=0
    for ei in range(rng.randint(1,3)):
        node,tr=rng.choice(positions);cargo=[]
        for _ in range(rng.randrange(4)):
            cargo.append(gid);dests[gid]=rng.randrange(4);gifts[gid]=Gift(gid,dests[gid],ei);gid+=1
        elves.append(Elf(ei,node,Transit(*tr) if tr else None,cargo))
    for gi in range(rng.randint(1,4)):
        node,tr=rng.choice(positions);timer=rng.choice([0,0,0,1,2,3]);busy=None
        if timer:
            busy=gid;gifts[gid]=Gift(gid,0,0,DESTROYING);gid+=1
        goblins.append(Goblin(gi,node,Transit(*tr) if tr else None,timer,busy,rng.randrange(4) if not timer else 0))
    cfg=GameConfig(n_elves=len(elves),n_goblins=len(goblins),n_nodes=4,n_gifts=max(1,gid),n_roadblocks=1,t_max=100,destroy_ticks=3,goblin_max_dwell=3)
    order=list(range(len(goblins)));rng.shuffle(order)
    blocks={frozenset([0,2])} if case%4==0 else set()
    s=GameState(graph,blocks,gifts,elves,goblins,order,cfg)
    em=[rng.choice([None,*s.elf_neighbors(e.node)]) if e.node is not None else None for e in elves]
    gm=[rng.choice([None,*graph[g.node]]) if g.node is not None else None for g in goblins]
    before=snapshot(s);carried={gid for gid,g in gifts.items() if g.status==CARRIED}
    step(s,em,gm)
    expected=snapshot(s)
    expected['lost']=sorted(gid for gid in carried if gifts[gid].status==DESTROYING)
    expected['delivered']=sorted(gid for gid in carried if gifts[gid].status=='delivered')
    out.append(dict(before=before,expected=expected,elfMoves=em,goblinMoves=gm,destinations=dests,order=order,blocks=[[0,2]] if blocks else []))
print(json.dumps(dict(graph=graph,cases=out),separators=(',',':')))
