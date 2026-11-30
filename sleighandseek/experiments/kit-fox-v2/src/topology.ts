import type {Graph} from './graph.ts';
export interface Pocket {gate:number;nodes:number[];}

/** Finite risk only on entering a one-exit region with cargo elsewhere. Not a prohibition. */
export function pocketEntryRisk(topology:Topology,graph:Graph,from:number,to:number,destinations:number[],danger:Float64Array):number {
  const id=topology.owner[to],p=topology.pockets[id];
  if(!p||p.gate!==from||topology.owner[from]===id||!destinations.length)return 0;
  const inside=destinations.filter(v=>topology.owner[v]===id);
  if(inside.length===destinations.length)return 0;
  const trip=inside.length?2*Math.min(...inside.map(v=>graph.distance(from,v)))+2:4;
  const pressure=Math.max(0,Math.min(1,(trip-danger[p.gate])/trip));
  return pressure*(1-inside.length/destinations.length);
}
/** One-exit DFS components of at most 80 nodes/half the map. Unlike bridges, this includes a
 * whole cycle attached through one articulation. Rebuilt with the actual roadblocked Elf graph. */
export class Topology {
  pockets:Pocket[]=[];owner:Int32Array;
  constructor(graph:Graph,maxSize=80) {
    const n=graph.n,disc=new Int32Array(n).fill(-1),low=new Int32Array(n),parent=new Int32Array(n).fill(-1),ptr=new Int32Array(n),order:number[]=[],stack:number[]=[];
    for(let root=0;root<n;root++) {
      if(disc[root]>=0)continue;
      disc[root]=low[root]=order.length;order.push(root);stack.push(root);
      while(stack.length) {
        const u=stack[stack.length-1];
        if(ptr[u]<graph.adj[u].length) {
          const v=graph.adj[u][ptr[u]++].to;if(v===parent[u])continue;
          if(disc[v]>=0) {low[u]=Math.min(low[u],disc[v]);continue;}
          parent[v]=u;disc[v]=low[v]=order.length;order.push(v);stack.push(v);
        } else {
          stack.pop();const p=parent[u];if(p<0)continue;
          const size=order.length-disc[u];
          if(low[u]>=disc[p]&&size<=Math.min(maxSize,Math.floor(n/2))) this.pockets.push({gate:p,nodes:order.slice(disc[u])});
          low[p]=Math.min(low[p],low[u]);
        }
      }
    }
    this.pockets.sort((a,b)=>b.nodes.length-a.nodes.length||a.gate-b.gate);
    this.owner=new Int32Array(n).fill(-1);
    for(let i=0;i<this.pockets.length;i++) for(const v of this.pockets[i].nodes) if(this.owner[v]<0)this.owner[v]=i;
  }
}
