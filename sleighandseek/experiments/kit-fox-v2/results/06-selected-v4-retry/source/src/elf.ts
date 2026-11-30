import type {Graph,Edge} from './graph.ts';
import type {Observation,Unit} from './types.ts';
import {endpoint,firstCatchStep,remaining} from './tactics.ts';
import {PARAMS as P} from './params.ts';
import {TacticalSearch} from './tactical-search.ts';
import {Topology,pocketEntryRisk} from './topology.ts';
interface Memory {nodes:number[];cargo:number;progress:number;target:number;}

/** Receding-horizon orienteering with finite cargo-loss economics, not absolute safety. */
export class ElfController {
  graph:Graph;hunter:Graph;destinations:Record<string,number>;tMax:number;
  memory=new Map<number,Memory>();
  tactical:TacticalSearch;
  topology:Topology;
  constructor(graph:Graph,hunter:Graph,destinations:Record<string,number>,tMax:number,destroyTicks=3,maxDwell=3) {
    this.graph=graph;this.hunter=hunter;this.destinations=destinations;this.tMax=tMax;
    this.tactical=new TacticalSearch(graph,hunter,destinations,destroyTicks,maxDwell);
    this.topology=new Topology(graph);
  }
  moves(obs:Observation):(number|null)[] {
    const n=this.graph.n, danger=new Float64Array(n).fill(Infinity), second=new Float64Array(n).fill(Infinity);
    // Two distinct hunters, not two paths from one hunter.
    for(const g of obs.goblins) for(let v=0;v<n;v++) {
      const t=firstCatchStep(this.hunter,g,v);
      if(t<danger[v]) {second[v]=danger[v];danger[v]=t;} else if(t<second[v]) second[v]=t;
    }
    const deadline=performance.now()+60;
    return obs.my.map(unit=>{
      if(unit.node===null || !unit.legal_targets.length) return null;
      const from=unit.node, gifts=obs.carrying?.[unit.idx]??[];
      if(!gifts.length) return this.decoy(unit,obs,danger);
      const mem=this.memory.get(unit.idx)??{nodes:[],cargo:gifts.length,progress:obs.tick,target:-1};
      if(mem.cargo!==gifts.length) {mem.cargo=gifts.length;mem.progress=obs.tick;}
      if(mem.nodes.at(-1)!==from) {mem.nodes.push(from);if(mem.nodes.length>10)mem.nodes.shift();}
      this.memory.set(unit.idx,mem);
      const left=this.tMax-obs.tick, recover=obs.tick-mem.progress>=P.recoveryTicks;
      const targets=gifts.map(gid=>{
        const node=this.destinations[gid], d=this.graph.distance(from,node);
        let onward=Infinity;
        for(const other of gifts) if(other!==gid) onward=Math.min(onward,this.graph.distance(node,this.destinations[other]));
        return {gid,node,d,onward:Number.isFinite(onward)?onward:0};
      }).sort((a,b)=>a.d-b.d||a.gid-b.gid);
      if(targets[0].node===from) return null;
      const sprint=left<=Math.max(100,targets[0].d*1.8), risk=sprint?4:recover?6:danger[from]<=9?P.dangerRisk:P.risk;
      // Unreachable head gifts are genuinely cheap armor. Last-gift losses are never cheap.
      const top=gifts[0], topDist=this.graph.distance(from,this.destinations[top]);
      const armor=gifts.length>1 && topDist>left ? 0.15 : 1;
      const source=this.graph.distances[from], legal=new Set(unit.legal_targets);
      const penalty=(u:number,e:Edge):number=>{
        const elapsed=source[u]+e.weight, gap=danger[e.to]-elapsed;
        const attenuation=Math.exp(-source[u]/P.horizon);
        let cost=armor*(risk*Math.exp(-Math.max(0,gap)/5)+P.secondThreat*Math.exp(-Math.max(0,second[e.to]-elapsed)/4))*attenuation;
        if(u!==from) return cost;
        if(P.elfBottlenecks) cost+=P.pocketRisk*pocketEntryRisk(this.topology,this.graph,from,e.to,gifts.map(g=>this.destinations[g]),danger);
        let unavoidable=0;
        for(const g of obs.goblins) {
          if(g.destroy_timer) continue;
          // These are finite surrogate loss costs. Enemy choices are not known in advance.
          if(g.node===e.to) cost+=P.crossingLoss*0.6*armor;
          if(g.transit?.frm===e.to && g.transit.to===from) cost+=P.crossingLoss*armor;
          if(g.transit?.to===e.to && Math.abs(remaining(g)-e.weight)<=1) cost+=P.crossingLoss*0.6*armor;
          if(g.node===from || (g.transit?.to===from && remaining(g)===1) || (g.node!==null && this.hunter.weight(g.node,from)===1)) unavoidable++;
        }
        // If a catch at the source is unavoidable, do not tax every exit repeatedly. But a head-gift
        // arrival cannot score when that very gift is stolen first (including multiple catches).
        if(unavoidable && gifts.slice(0,unavoidable).some(gid=>this.destinations[gid]===e.to)) cost+=P.crossingLoss;
        if(e.to===mem.nodes.at(-2)) cost+=recover?8:1.5;
        if(recover) cost+=mem.nodes.filter(v=>v===e.to).length*5;
        const escapes=this.graph.adj[e.to].filter(exit=>exit.to!==from && danger[exit.to]>e.weight+exit.weight+1).length;
        if(!escapes && danger[e.to]<=e.weight+3) cost+=risk*0.75*armor;
        return cost;
      };
      // Costs are fixed from the snapshot, so a single label per node is valid Dijkstra.
      const tree=performance.now()<deadline?this.graph.search(from,penalty,legal):undefined;
      let best=Infinity,choice:number|null=null,target=targets[0].gid;
      for(const t of targets) {
        if(t.d>left) continue;
        let score=(tree?.distance[t.node]??Infinity)+(sprint?0:0.12*t.onward);
        if(t.gid===mem.target) score*=0.96;
        if(score<best && legal.has(tree!.first[t.node])) {best=score;choice=tree!.first[t.node];target=t.gid;}
      }
      if(choice===null) for(const e of this.graph.adj[from]) if(legal.has(e.to)) {
        const score=e.weight+this.graph.distance(e.to,targets[0].node)+penalty(from,e);
        if(score<best) {best=score;choice=e.to;}
      }
      mem.target=target;
      if(P.tacticalSearch && gifts.length<=P.tacticalCargoLimit && performance.now()<deadline-20) return this.tactical.choose(unit,gifts,obs.goblins,choice,left).move;
      return choice;
    });
  }
  decoy(unit:Unit,obs:Observation,danger:Float64Array):number|null {
    const loaded=obs.elves.filter(e=>e.idx!==unit.idx&&(obs.carrying?.[e.idx]?.length??0)>0);
    let best=-Infinity,choice:number|null=null;
    for(const next of unit.legal_targets) {
      const separation=loaded.length?Math.min(...loaded.map(e=>this.hunter.distance(endpoint(e),next))):0;
      const score=separation-0.3*Math.min(30,danger[next]);
      if(score>best) {best=score;choice=next;}
    }
    return choice;
  }
}
