import {Graph} from './graph.ts';
import {insertionRoutes,detourBlocks,coverage} from './draft.ts';
import {ElfController} from './elf.ts';
import {GoblinController} from './goblin.ts';
import {PARAMS as P} from './params.ts';
import type {Static,LoadoutView,Loadout,ElfView,GoblinView,SlowView,Observation,Road} from './types.ts';

export class Strategy {
  stat:Static; base:Graph; hunter:Graph; evader:Graph; destinations:Record<string,number>;
  elf?:ElfController; goblin?:GoblinController;
  terrainKey='';
  constructor(stat:Static) {
    this.stat=stat;this.destinations=stat.side==='elf'?stat.gift_dests??{}:{};
    this.base=new Graph(stat.graph);this.base.prepare();this.hunter=this.base;this.evader=this.base;
  }
  loadout(view:LoadoutView):Loadout {
    const routes=insertionRoutes(this.base,view.gift_ids,this.destinations,view.n_elves,P.balance);
    for(const route of Object.values(routes)) {
      const isolation=new Map(route.map(gid=>{
        const distances=route.filter(g=>g!==gid).map(g=>this.base.distance(this.destinations[g],this.destinations[gid]));
        return [gid,distances.length?Math.min(...distances)+P.sacrificeIsolation*distances.reduce((a,b)=>a+b,0)/distances.length:0];
      }));
      route.sort((a,b)=>isolation.get(b)!-isolation.get(a)!||a-b);
    }
    return routes;
  }
  slowTiles(_view:SlowView):number[] {return [];}
  sync(tiles:number[],blocks:Road[],prepare:boolean):void {
    const key=[...tiles].sort((a,b)=>a-b).join(',')+'|'+blocks.map(([u,v])=>Graph.key(u,v)).sort().join(',');
    if(key===this.terrainKey) return;
    this.terrainKey=key;
    this.hunter=tiles.length?new Graph(this.stat.graph,tiles,this.stat.slow_ticks??1):this.base;
    this.evader=blocks.length?new Graph(this.stat.graph,tiles,this.stat.slow_ticks??1,blocks):this.hunter;
    if(prepare) {
      if(this.hunter!==this.base) this.hunter.prepare();
      if(this.evader!==this.hunter) this.evader.prepare(0);
    }
    // Unexpected draft fallbacks use lazy SSSP rows, never a tick-0 APSP rebuild.
    this.elf=undefined;this.goblin=undefined;
  }
  goblinSetup(view:GoblinView):{starts:number[];roadblocks:Road[]} {
    const tiles=view.slow_tiles??[];this.sync(tiles,[],true);
    const roadblocks=detourBlocks(this.hunter,view.n_roadblocks,P.roadblockCandidates), starts=coverage(this.hunter,view.n_goblins);
    this.sync(tiles,roadblocks,true);this.goblin=new GoblinController(this.hunter,this.evader,this.stat.goblin_max_dwell,this.stat.t_max);
    return {starts,roadblocks};
  }
  elfStarts(view:ElfView):number[] {
    this.sync(view.slow_tiles??[],view.roadblocks,true);
    const banned=new Set(Object.values(this.destinations)), safety=new Float64Array(this.base.n).fill(Infinity), starts:number[]=[];
    for(const g of view.goblin_starts) for(let v=0;v<this.base.n;v++) safety[v]=Math.min(safety[v],this.hunter.distance(g,v));
    for(let elf=0;elf<view.n_elves;elf++) {
      const gifts=view.carrying[elf]??[];
      let best=Infinity,choice=view.default_starts[elf];
      for(let node=0;node<this.base.n;node++) {
        if(banned.has(node)||view.goblin_starts.includes(node)) continue;
        let cursor=node,elapsed=0,benefit=0;const used=new Set<number>();
        for(let step=0;step<Math.min(3,gifts.length);step++) {
          let selected=-1,distance=Infinity;
          for(const gift of gifts) {
            if(used.has(gift)) continue;
            const travel=this.evader.distance(cursor,this.destinations[gift]);
            if(travel<distance) {selected=gift;distance=travel;}
          }
          if(selected<0) break;
          used.add(selected);cursor=this.destinations[selected];elapsed+=distance;
          benefit+=Math.min(9,Math.max(-9,safety[cursor]-elapsed))/(1+step*0.4);
        }
        const first=gifts.length?Math.min(...gifts.map(g=>this.evader.distance(node,this.destinations[g]))):0;
        const crowd=starts.reduce((sum,other)=>sum+Math.max(0,10-this.evader.distance(node,other)),0);
        const cost=first+elapsed*0.14-benefit*0.65-Math.min(40,safety[node])*P.startSafety+crowd+(safety[node]<4?60:0)+(this.evader.adj[node].length<2?10:0);
        if(cost<best) {best=cost;choice=node;}
      }
      starts.push(choice);
    }
    this.elf=new ElfController(this.evader,this.hunter,this.destinations,this.stat.t_max,this.stat.destroy_ticks,this.stat.goblin_max_dwell);return starts;
  }
  moves(obs:Observation):(number|null)[] {
    this.sync(obs.slow_tiles??[],obs.roadblocks,false);
    let choices:(number|null)[];
    if(this.stat.side==='elf') {
      this.elf??=new ElfController(this.evader,this.hunter,this.destinations,this.stat.t_max,this.stat.destroy_ticks,this.stat.goblin_max_dwell);
      choices=this.elf.moves(obs);
    } else {
      this.goblin??=new GoblinController(this.hunter,this.evader,this.stat.goblin_max_dwell,this.stat.t_max);
      choices=this.goblin.moves({tick:obs.tick,score:obs.score,my:obs.my,goblins:obs.goblins,
        elves:obs.elves.map(({idx,node,transit})=>({idx,node,transit}))});
    }
    return obs.my.map((u,i)=>u.node!==null&&Number.isInteger(choices[i])&&u.legal_targets.includes(choices[i]!)?choices[i]:null);
  }
}
