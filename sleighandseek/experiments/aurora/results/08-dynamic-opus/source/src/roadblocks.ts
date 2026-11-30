import type {Graph} from "./graph.ts";
import type {Road} from "./types.ts";

/** Deterministic sampled shortest-path-tree traffic on the CURRENT open graph.
 * Recomputed after closures, so traffic diverted by previous blocks is not ignored. */
export function trafficWithClosures(graph:Graph, blocked:Set<number>):Float64Array {
  const traffic=new Float64Array(graph.roads.length);
  const samples=Math.min(24,graph.n);
  for(let s=0;s<samples;s++) {
    const tree=graph.dijkstra(Math.floor((s+0.5)*graph.n/samples),blocked);
    const sizes=new Float64Array(graph.n).fill(1);
    for(let i=tree.order.length-1;i>0;i--) {
      const u=tree.order[i],p=tree.parent[u];
      sizes[p]+=sizes[u];
      traffic[graph.adj[u].find(e=>e.to===p)!.id]+=sizes[u];
    }
  }
  let max=1;for(const value of traffic) max=Math.max(max,value);
  for(let i=0;i<traffic.length;i++) traffic[i]/=max;
  return traffic;
}

export function adaptiveBlocks(graph:Graph,count:number,shortlist:number):Road[] {
  const blocked=new Set<number>(), result:Road[]=[];
  while(result.length<count) {
    const traffic=trafficWithClosures(graph,blocked);
    const candidates=graph.roads.map(([u,v],id)=>({u,v,id,weight:graph.weight(u,v)}))
      .filter(e=>!blocked.has(e.id))
      .sort((a,b)=>(0.15+traffic[b.id])/b.weight-(0.15+traffic[a.id])/a.weight||a.id-b.id)
      .slice(0,shortlist);
    let best=0,selected=-1;
    for(const edge of candidates) {
      blocked.add(edge.id);
      const alternate=graph.dijkstra(edge.u,blocked,edge.v).distance[edge.v];
      blocked.delete(edge.id);
      if(!Number.isFinite(alternate)) continue; // Every accepted closure preserves connectivity.
      const value=Math.min(60,alternate-edge.weight)*(0.25+traffic[edge.id]);
      if(value>best) {best=value;selected=edge.id;}
    }
    if(selected<0) break;
    blocked.add(selected);result.push(graph.roads[selected]);
  }
  return result;
}
