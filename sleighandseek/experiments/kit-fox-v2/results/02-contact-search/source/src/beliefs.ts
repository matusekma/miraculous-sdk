import type {Graph} from './graph.ts';
import type {Goblin, Position} from './types.ts';
import {collided,firstCatchStep} from './tactics.ts';
export interface PublicObservation {tick:number;score:number;elves:Position[];goblins:Goblin[];}
interface Track {probability:Float64Array; visited:Uint8Array; deliveries:number; lastDelivery:number;}

/** Only public positions, timers and aggregate score enter this model. */
export class Beliefs {
  hunter:Graph; evader:Graph;
  tracks=new Map<number,Track>(); empty=new Set<number>(); banned:Uint8Array;
  previous?:PublicObservation;
  constructor(hunter:Graph,evader:Graph) {this.hunter=hunter;this.evader=evader;this.banned=new Uint8Array(hunter.n);}
  observe(obs:PublicObservation):void {
    const n=this.hunter.n, prev=this.previous, consecutive=prev && obs.tick===prev.tick+1;
    if(obs.tick===0) for(const e of obs.elves) if(e.node!==null) this.banned[e.node]=1;
    const arrivals=consecutive ? obs.elves.filter(e=>e.node!==null && prev.elves.find(p=>p.idx===e.idx)?.node!==e.node) : [];
    const delta=prev ? obs.score-prev.score : 0;
    const delivered=delta>0 && arrivals.length===delta ? new Set(arrivals.map(e=>e.idx)) : new Set<number>();
    for(const e of obs.elves) {
      let track=this.tracks.get(e.idx);
      if(!track) {track={probability:new Float64Array(n).fill(1/n),visited:new Uint8Array(n),deliveries:0,lastDelivery:0};this.tracks.set(e.idx,track);}
      if(e.node!==null) track.visited[e.node]=1;
      if(delivered.has(e.idx)) {track.deliveries++;track.lastDelivery=obs.tick; if(e.node!==null) this.banned[e.node]=1;}
      const old=prev?.elves.find(p=>p.idx===e.idx);
      if(consecutive && old) {
        for(const g of obs.goblins) {
          const before=prev.goblins.find(p=>p.idx===g.idx);
          if(before && before.destroy_timer===0 && g.destroy_timer===0 && collided(old,e,before,g)) this.empty.add(e.idx);
        }
      }
      let from=-1,to=-1,cost=0;
      if(consecutive && old?.node!==null && old?.node!==undefined) {
        if(e.transit?.progress===1) {from=old.node;to=e.transit.to;cost=e.transit.weight;}
        else if(e.node!==null && e.node!==old.node) {from=old.node;to=e.node;cost=this.evader.weight(from,to);}
      }
      const b=track.probability, mix=delivered.has(e.idx)?0.75:from>=0?0.04:0;
      const chased=from>=0 && !!prev?.goblins.some(g=>firstCatchStep(this.hunter,g,from)<=5), beta=chased?0.10:0.30;
      let total=0,valid=0;
      for(let v=0;v<n;v++) {
        if(this.banned[v] || track.visited[v]) {b[v]=0;continue;}
        valid++;
        let p=(1-mix)*b[v]+mix/n;
        if(from>=0) p*=Math.exp(beta*Math.max(-20,this.evader.distance(from,v)-this.evader.distance(to,v)-cost));
        b[v]=p;total+=p;
      }
      if(total>1e-12) for(let v=0;v<n;v++) b[v]/=total;
      else if(valid) for(let v=0;v<n;v++) b[v]=this.banned[v]||track.visited[v]?0:1/valid;
    }
    // Deep-enough public snapshot; no references to secret cargo fields, even in in-process tests.
    this.previous={tick:obs.tick,score:obs.score,elves:obs.elves.map(e=>({...e,transit:e.transit?{...e.transit}:null})),goblins:obs.goblins.map(g=>({...g,transit:g.transit?{...g.transit}:null}))};
  }
}
