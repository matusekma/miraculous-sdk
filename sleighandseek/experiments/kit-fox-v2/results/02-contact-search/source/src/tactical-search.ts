import type {Graph} from './graph.ts';
import type {Goblin,Unit} from './types.ts';
import {combatStep} from './combat.ts';
import type {CombatState} from './combat.ts';
import {endpoint,remaining,firstCatchStep,killShot} from './tactics.ts';

/** Bounded local policy rollouts, NOT exhaustive minimax. Models three enemy responses and two
 * seeded-order hypotheses; the engine kernel is exact, the modeled opponent and continuation aren't. */
export class TacticalSearch {
  evader:Graph;hunter:Graph;destinations:Record<string,number>;destroyTicks:number;maxDwell:number;
  constructor(evader:Graph,hunter:Graph,destinations:Record<string,number>,destroyTicks:number,maxDwell:number) {
    this.evader=evader;this.hunter=hunter;this.destinations=destinations;this.destroyTicks=destroyTicks;this.maxDwell=maxDwell;
  }
  choose(unit:Unit,cargo:number[],goblins:Goblin[],baseline:number|null,left:number):{move:number|null;steps:number} {
    if(unit.node===null||!cargo.length||!goblins.length) return {move:baseline,steps:0};
    const from=unit.node,nearest=Math.min(...cargo.map(g=>this.evader.distance(from,this.destinations[g])));
    const ranked=goblins.map(g=>({g,t:firstCatchStep(this.hunter,g,from)})).sort((a,b)=>a.t-b.t||a.g.idx-b.g.idx);
    if(ranked[0].t>6) return {move:baseline,steps:0};
    const local=ranked.slice(0,4).map(x=>x.g);
    // Baseline, waiting, and at most four additional exits. This caps work even at high-degree hubs.
    const exits=[...unit.legal_targets].sort((a,b)=>{
      const rank=(v:number)=>this.evader.weight(from,v)+Math.min(...cargo.map(g=>this.evader.distance(v,this.destinations[g])));
      return rank(a)-rank(b)||a-b;
    }).slice(0,4);
    const options=[...new Set<number|null>([baseline,null,...exits])];
    const horizon=Math.min(left,16,Math.max(6,...options.map(v=>v===null?1:this.evader.weight(from,v)+2)));
    const initial:CombatState={elves:[{idx:unit.idx,node:from,transit:null,carrying:[...cargo]}],goblins:local,delivered:[],lost:[]};
    const lossValue=new Map(cargo.map(gid=>[gid,this.evader.distance(from,this.destinations[gid])>left?1:10+18*Math.exp(-this.evader.distance(from,this.destinations[gid])/12)]));
    let best=-Infinity,choice=baseline,steps=0;
    for(const action of options) {
      const values:number[]=[];
      for(let model=0;model<3;model++) {
        let s=initial;
        for(let tick=0;tick<horizon&&s.elves[0].carrying.length;tick++) {
          const move=tick===0?action:this.continueElf(s);
          const em=s.elves[0],projection=em.transit?.to??move??em.node!;
          const gm=s.goblins.map(g=>{
            if(g.transit||g.destroy_timer) return null;
            const legal=this.hunter.adj[g.node!].map(e=>e.to);
            const shot=killShot(this.hunter,{...g,legal_targets:legal},[em]);if(shot!==undefined)return shot;
            const target=model===0?endpoint(em):projection;
            const moves:(number|null)[]=[...legal];if(g.dwell<this.maxDwell)moves.push(null);
            let best=Infinity,choice:number|null=null;
            for(const v of moves) {
              const weight=v===null?1:this.hunter.weight(g.node!,v),node=v??g.node!;
              let cost=weight+this.hunter.distance(node,target);
              if(model===2) cost+=0.4*this.hunter.distance(node,endpoint(em));
              if(cost<best) {best=cost;choice=v;}
            }
            return choice;
          });
          const order=s.goblins.map((_,i)=>i);if(model===2)order.reverse();
          s=combatStep(this.hunter,this.evader,s,[move],gm,this.destinations,this.destroyTicks,this.maxDwell,order);steps++;
        }
        const elf=s.elves[0],node=endpoint(elf),rem=remaining(elf);
        const next=elf.carrying.length?Math.min(...elf.carrying.map(g=>rem+this.evader.distance(node,this.destinations[g]))):0;
        const danger=elf.carrying.length?Math.min(...s.goblins.map(g=>firstCatchStep(this.hunter,g,node)-rem)):10;
        const future=elf.carrying.reduce((sum,g)=>sum+Math.exp(-(rem+this.evader.distance(node,this.destinations[g]))/20),0);
        values.push(s.delivered.length*55-s.lost.reduce((sum,g)=>sum+lossValue.get(g)!,0)
          +0.6*(nearest-next)+2*future-2*Math.max(0,3-danger)*Math.min(3,elf.carrying.length));
      }
      const score=0.65*values.reduce((a,b)=>a+b,0)/values.length+0.35*Math.min(...values)-(action===null?1.5:0)+(action===baseline?2:0);
      if(score>best) {best=score;choice=action;}
    }
    return {move:choice,steps};
  }
  private continueElf(s:CombatState):number|null {
    const e=s.elves[0];if(e.node===null||!e.carrying.length)return null;
    const from=e.node;
    if(e.carrying.some(g=>this.destinations[g]===from))return null;
    let best=Infinity,choice:number|null=null;
    for(const move of [null,...this.evader.adj[from].map(e=>e.to)]) {
      const node=move??from,cost=move===null?1:this.evader.weight(from,node);
      const distance=Math.min(...e.carrying.map(g=>this.evader.distance(node,this.destinations[g])));
      const slack=Math.min(...s.goblins.map(g=>firstCatchStep(this.hunter,g,node)))-cost;
      let risk=9*Math.exp(-Math.max(0,slack)/3);
      for(const g of s.goblins) if(!g.destroy_timer&&g.transit?.frm===node&&g.transit.to===from)risk+=25;
      const score=cost+distance+risk+(move===null?2:0);
      if(score<best) {best=score;choice=move;}
    }
    return choice;
  }
}
