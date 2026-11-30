import type {Graph} from './graph.ts';
import type {Position,Goblin} from './types.ts';
import {collided} from './tactics.ts';
export interface CombatElf extends Position {carrying:number[];}
export interface CombatState {elves:CombatElf[];goblins:Goblin[];delivered:number[];lost:number[];}
interface Motion {before:Position;after:Position;nodes:number[];moved:boolean;}
function copyPosition<T extends Position>(p:T):T {return {...p,transit:p.transit?{...p.transit}:null};}
function advance(unit:Position,action:number|null,graph:Graph,forced=false):Motion {
  const before=copyPosition(unit),nodes:number[]=[];
  let moved=false;
  if(unit.transit) {
    const t=unit.transit;t.progress++;moved=true;
    if(t.progress>=t.weight) {unit.node=t.to;unit.transit=null;nodes.push(t.to);}
  } else {
    const from=unit.node!;nodes.push(from);
    if(action===null||!Number.isFinite(graph.weight(from,action))) action=forced?graph.adj[from][0]?.to??null:null;
    if(action!==null) {
      const weight=graph.weight(from,action);moved=true;
      if(weight===1) {unit.node=action;nodes.push(action);}
      else {unit.node=null;unit.transit={frm:from,to:action,progress:1,weight};}
    }
  }
  return {before,after:copyPosition(unit),nodes,moved};
}

/** Exact step for represented units and supplied actions/order. Does not predict enemy actions.
 * Site's hidden seeded hunter order must be supplied when known, or sampled by the caller. */
export function combatStep(hunter:Graph,evader:Graph,input:CombatState,elfMoves:(number|null)[],goblinMoves:(number|null)[],
  destinations:Record<string,number>,destroyTicks:number,maxDwell:number,order:number[]=input.goblins.map((_,i)=>i)):CombatState {
  const s:CombatState={elves:input.elves.map(e=>({...copyPosition(e),carrying:[...e.carrying]})),goblins:input.goblins.map(copyPosition),delivered:[...input.delivered],lost:[...input.lost]};
  const busy=input.goblins.map(g=>g.destroy_timer>0),countdown=input.goblins.map(g=>g.destroy_timer>0&&g.transit===null);
  const gm=s.goblins.map((g,i)=>{
    if(busy[i]) {if(g.transit)advance(g,null,hunter);return null;}
    const motion=advance(g,goblinMoves[i]??null,hunter,g.dwell>=maxDwell);
    g.dwell=motion.moved?0:g.dwell+1;return motion;
  });
  const em=s.elves.map((e,i)=>advance(e,elfMoves[i]??null,evader));
  const caught=new Set<number>();
  const take=(gi:number,ei:number,node:number|null):void=>{
    const g=s.goblins[gi],e=s.elves[ei],gid=e.carrying.shift()!;
    s.lost.push(gid);g.destroy_timer=destroyTicks;g.dwell=0;caught.add(gi);
    if(node!==null) {g.node=node;g.transit=null;}
  };
  // The engine processes ALL node catches before ANY road catch, in seeded Goblin order.
  for(const gi of order) {
    const g=gm[gi];if(!g)continue;
    for(let ei=0;ei<s.elves.length;ei++) {
      if(!s.elves[ei].carrying.length)continue;
      const e=em[ei],shared=g.nodes.filter(v=>e.nodes.includes(v));
      if(!shared.length)continue;
      const swap=g.before.node!==null&&g.after.node!==null&&e.before.node!==null&&e.after.node!==null
        &&g.before.node===e.after.node&&g.after.node===e.before.node&&g.before.node!==g.after.node;
      if(swap)continue;
      take(gi,ei,Math.min(...shared));break;
    }
  }
  for(const gi of order) {
    const g=gm[gi];if(!g||caught.has(gi))continue;
    for(let ei=0;ei<s.elves.length;ei++) {
      if(!s.elves[ei].carrying.length)continue;
      const e=em[ei];
      // No remaining shared-node catch is possible here. collided also covers weight-one swaps.
      if(collided(g.before,g.after,e.before,e.after)) {take(gi,ei,null);break;}
    }
  }
  for(const e of s.elves) if(e.node!==null) {
    e.carrying=e.carrying.filter(gid=>{if(destinations[gid]!==e.node)return true;s.delivered.push(gid);return false;});
  }
  for(let i=0;i<s.goblins.length;i++) if(countdown[i]) {s.goblins[i].destroy_timer--;if(!s.goblins[i].destroy_timer)s.goblins[i].dwell=0;}
  return s;
}
