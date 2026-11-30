import type {Graph} from './graph.ts';
import type {Goblin,Position,Unit} from './types.ts';
import {Beliefs} from './beliefs.ts';
import type {PublicObservation} from './beliefs.ts';
import {endpoint,remaining,killShot} from './tactics.ts';
import {PARAMS as P} from './params.ts';
const SIGMOID=Float64Array.from({length:97},(_,i)=>1/(1+Math.exp(-0.5*(i-48))));
const sigmoid=(x:number):number=>SIGMOID[Math.max(0,Math.min(96,Math.round(x)+48))];
export class GoblinController {
  graph:Graph;evader:Graph;maxDwell:number;beliefs:Beliefs;
  previousAssignment=new Map<number,number>();
  constructor(graph:Graph,evader:Graph,maxDwell:number) {
    this.graph=graph;this.evader=evader;this.maxDwell=maxDwell;this.beliefs=new Beliefs(graph,evader);
  }
  moves(obs:PublicObservation & {my:Unit[]}):(number|null)[] {
    this.beliefs.observe(obs);
    const elves=obs.elves.filter(e=>!this.beliefs.empty.has(e.idx));
    const moves=new Map<number,number|null>(), assignment=new Map<number,number>(), units=new Map(obs.my.map(u=>[u.idx,u]));
    const deadline=performance.now()+60;
    // Priority catches before tactical assignments. Busy hunters are never killers.
    for(const g of obs.goblins) {
      if(g.node===null || g.destroy_timer) {moves.set(g.idx,null);continue;}
      const u=units.get(g.idx); if(!u) continue;
      const shot=killShot(this.graph,u,elves);
      if(shot!==undefined) {
        moves.set(g.idx,shot);
        const victim=elves.find(e=>killShot(this.graph,u,[e])!==undefined)!;
        assignment.set(g.idx,victim.idx);
      }
    }
    if(!elves.length) return obs.my.map(u=>this.fallback(u,obs.goblins.find(g=>g.idx===u.idx)!));
    const counts=new Map(elves.map(e=>[e.idx,0]));
    for(const e of assignment.values()) counts.set(e,counts.get(e)!+1);
    // Equal cargo priors are safer than permanently downweighting an evasive loaded Elf.
    const quota=Math.ceil(obs.goblins.length/elves.length);
    const pairs=obs.goblins.filter(g=>!assignment.has(g.idx)).flatMap(g=>elves.map(e=>({g,e,
      cost:remaining(g)+g.destroy_timer+this.graph.distance(endpoint(g),endpoint(e))-(this.previousAssignment.get(g.idx)===e.idx?P.squadHysteresis:0)})))
      .sort((a,b)=>a.cost-b.cost||a.g.idx-b.g.idx||a.e.idx-b.e.idx);
    for(const pair of pairs) {
      if(assignment.has(pair.g.idx)||counts.get(pair.e.idx)!>=quota) continue;
      assignment.set(pair.g.idx,pair.e.idx);counts.set(pair.e.idx,counts.get(pair.e.idx)!+1);
    }
    for(const e of elves) {
      const squad=obs.goblins.filter(g=>assignment.get(g.idx)===e.idx);
      if(!squad.length) continue;
      const origin=endpoint(e), offset=remaining(e), belief=this.beliefs.tracks.get(e.idx)!.probability;
      const local=Array.from({length:this.graph.n},(_,v)=>v).filter(v=>this.evader.distance(origin,v)<=P.cutterRadius)
        .sort((a,b)=>(belief[b]+1/this.graph.n)/(1+0.04*this.evader.distance(origin,b))-(belief[a]+1/this.graph.n)/(1+0.04*this.evader.distance(origin,a))||a-b).slice(0,P.cutterNodes);
      const elfT=local.map(v=>offset+this.evader.distance(origin,v));
      const weights=local.map(v=>(P.bayesWeight*belief[v]+(1-P.bayesWeight)/this.graph.n)/(1+0.03*this.evader.distance(origin,v)));
      const mass=weights.reduce((a,b)=>a+b,0)||1;
      const coverage=new Float64Array(local.length).fill(Infinity), occupied=new Set<number>();
      const commit=(g:Goblin,next:number|null):void=>{
        const dest=g.transit?g.transit.to:next??g.node!, delay=g.transit?remaining(g)+g.destroy_timer:g.destroy_timer?g.destroy_timer:next===null?1:this.graph.weight(g.node!,next);
        occupied.add(dest);
        for(let i=0;i<local.length;i++) coverage[i]=Math.min(coverage[i],delay+this.graph.distance(dest,local[i]));
      };
      const free=squad.filter(g=>!moves.has(g.idx)).sort((a,b)=>this.graph.distance(endpoint(a),origin)-this.graph.distance(endpoint(b),origin)||a.idx-b.idx);
      for(const g of squad) if(moves.has(g.idx)) commit(g,moves.get(g.idx)!);
      // One driver ensures progress. Other hunters reduce the region the Elf can reach first.
      if(free.length) {
        const driver=free.shift()!, u=units.get(driver.idx)!;
        let best=Infinity,chosen:number|null=null;
        for(const next of u.legal_targets) {
          const score=this.graph.weight(driver.node!,next)+this.graph.distance(next,origin);
          if(score<best) {best=score;chosen=next;}
        }
        moves.set(driver.idx,chosen);commit(driver,chosen);
      }
      for(const g of free) {
        const unit=units.get(g.idx)!, options:(number|null)[]=[...unit.legal_targets];
        if(g.dwell<this.maxDwell) options.push(null);
        let best=Infinity,choice:number|null=null;
        for(const next of options) {
          const dest=next??g.node!, cost=next===null?1:this.graph.weight(g.node!,next), chase=this.graph.distance(dest,origin);
          let region=0;
          if(performance.now()<deadline) for(let i=0;i<local.length;i++) region+=weights[i]*sigmoid(Math.min(coverage[i],cost+this.graph.distance(dest,local[i]))-elfT[i]);
          const value=region/mass+P.cutterChase*(cost+chase)+(occupied.has(dest)&&chase>2?0.025:0)+(cost>=8&&chase>4?P.cutterSlow:0);
          if(value<best) {best=value;choice=next;}
        }
        moves.set(g.idx,choice);commit(g,choice);
      }
    }
    this.previousAssignment=assignment;
    return obs.my.map(u=>{
      const g=obs.goblins.find(g=>g.idx===u.idx)!;
      const choice=moves.get(u.idx);
      if(choice===undefined || (choice===null&&g.node!==null&&!g.destroy_timer&&g.dwell>=this.maxDwell)) return this.fallback(u,g);
      return choice;
    });
  }
  fallback(u:Unit,g:Goblin):number|null {
    if(u.node===null || g.destroy_timer || g.dwell<this.maxDwell) return null;
    return [...u.legal_targets].sort((a,b)=>this.graph.weight(u.node!,a)-this.graph.weight(u.node!,b)||a-b)[0]??null;
  }
}
