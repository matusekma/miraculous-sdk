import type {Graph} from './graph.ts';
import type {Goblin, Position, Unit} from './types.ts';
export const endpoint=(p:Position):number=>p.node ?? p.transit!.to;
export const remaining=(p:Position):number=>p.transit ? p.transit.weight-p.transit.progress : 0;

/** Earliest possible catch, steps 1,2,... from current observation. Not continuous occupancy. */
export function firstCatchStep(graph:Graph,g:Goblin,v:number):number {
  const origin=endpoint(g), travel=graph.distance(origin,v), rem=remaining(g);
  if(g.destroy_timer>0) return rem+g.destroy_timer+Math.max(1,travel);
  if(g.transit) return rem+travel;
  return Math.max(1,travel); // The departure node counts, including at the dwell limit.
}

function segment(before:Position,after:Position):[number,number,number,number,number]|null {
  const t=before.transit ?? after.transit;
  if(t) {
    const a=before.transit?.progress ?? 0, b=after.transit?.progress ?? t.weight;
    const lo=Math.min(t.frm,t.to), hi=Math.max(t.frm,t.to), forward=t.frm===lo;
    return [lo,hi,forward?a:t.weight-a,forward?b:t.weight-b,t.weight];
  }
  if(before.node!==null && after.node!==null && before.node!==after.node) {
    const lo=Math.min(before.node,after.node), hi=Math.max(before.node,after.node);
    return [lo,hi,before.node===lo?0:1,after.node===lo?0:1,1];
  }
  return null;
}
/** Observed collision only. Call for hunters active both before and after: no capture pinning. */
export function collided(a0:Position,a1:Position,b0:Position,b1:Position):boolean {
  const aa=[a0.node,a1.node].filter(v=>v!==null), bb=[b0.node,b1.node].filter(v=>v!==null);
  if(aa.some(v=>bb.includes(v))) return true;
  const a=segment(a0,a1), b=segment(b0,b1);
  // Cross-multiply integer progress. Floating thirds can miss exact mid-road meetings.
  return !!(a && b && a[0]===b[0] && a[1]===b[1] && (a[3]-a[2])*(b[3]-b[2])<0
    && (a[2]*b[4]-b[2]*a[4])*(a[3]*b[4]-b[3]*a[4])<=0);
}
/** undefined means no locked move; null is a deliberate occupancy catch. */
export function killShot(graph:Graph,unit:Unit,elves:Position[]):number|null|undefined {
  for(const e of elves) {
    if(e.node===unit.node) return unit.legal_targets[0] ?? null; // Departure occupancy catches too.
    if(e.node!==null && unit.legal_targets.includes(e.node) && graph.weight(unit.node!,e.node)===1) return e.node;
    if(e.transit?.to===unit.node && unit.legal_targets.includes(e.transit.frm)) return e.transit.frm;
  }
  return undefined;
}
