import type { Road } from './types.ts';

export interface Edge { to: number; weight: number; id: number; }
export interface SearchResult { distance: Float64Array; first: Int32Array; parent: Int32Array; order: number[]; }

/** Reusable indexed heap: decrease-key, at most N live entries, no per-push objects. */
export class Heap {
  nodes: Int32Array; position: Int32Array; keys: Float64Array; size = 0;
  constructor(n: number) { this.nodes = new Int32Array(n); this.position = new Int32Array(n).fill(-1); this.keys = new Float64Array(n); }
  reset(): void { this.size = 0; this.position.fill(-1); }
  push(u: number, key: number): void {
    let i = this.position[u];
    if (i < 0) i = this.size++;
    this.keys[u] = key;
    while (i > 0) {
      const p = (i - 1) >> 1, v = this.nodes[p];
      if (this.keys[v] < key || (this.keys[v] === key && v < u)) break;
      this.nodes[i] = v; this.position[v] = i; i = p;
    }
    this.nodes[i] = u; this.position[u] = i;
  }
  pop(): number {
    const u = this.nodes[0], last = this.nodes[--this.size]; this.position[u] = -1;
    if (!this.size) return u;
    let i = 0;
    while (i * 2 + 1 < this.size) {
      let c = i * 2 + 1;
      if (c + 1 < this.size && this.less(this.nodes[c + 1], this.nodes[c])) c++;
      if (!this.less(this.nodes[c], last)) break;
      this.nodes[i] = this.nodes[c]; this.position[this.nodes[i]] = i; i = c;
    }
    this.nodes[i] = last; this.position[last] = i; return u;
  }
  less(u: number, v: number): boolean { return this.keys[u] < this.keys[v] || (this.keys[u] === this.keys[v] && u < v); }
}

/** CSR for shortest paths, sorted adjacency objects for low-volume tactical/draft work.
 * Float64 distances deliberately avoid sentinel overflow outside the site's weight bounds. */
export class Graph {
  n: number; adj: Edge[][]; roads: Road[] = [];
  distances: Float64Array[] = [];
  centrality: Float64Array; traffic: Float64Array;
  off: Int32Array; to: Int32Array; weights: Int32Array; ids: Int32Array;
  heads: Int32Array; next: Int32Array; prev: Int32Array;
  heap: Heap;
  constructor(raw: Record<string, Record<string, number>>, tiles: number[] = [], slow = 1, blocks: Road[] = []) {
    this.n = Object.keys(raw).length; this.adj = Array.from({length:this.n}, () => []);
    const snow = new Set(tiles), closed = new Set(blocks.map(([u,v]) => Graph.key(u,v)));
    let maxW = 1;
    for (let u = 0; u < this.n; u++) for (const key of Object.keys(raw[u])) {
      const v = +key;
      if (v <= u || closed.has(Graph.key(u,v))) continue;
      const w = snow.has(u) || snow.has(v) ? Math.max(slow, raw[u][v]) : raw[u][v];
      if (!Number.isInteger(w) || w < 1 || w > 65535) throw new Error('unsupported road weight');
      maxW = Math.max(maxW, w);
      const id = this.roads.length; this.roads.push([u,v]);
      this.adj[u].push({to:v,weight:w,id}); this.adj[v].push({to:u,weight:w,id});
    }
    this.off = new Int32Array(this.n+1);
    for (let u=0;u<this.n;u++) { this.adj[u].sort((a,b)=>a.to-b.to); this.off[u+1]=this.off[u]+this.adj[u].length; }
    this.to = new Int32Array(this.off[this.n]); this.weights = new Int32Array(this.to.length); this.ids = new Int32Array(this.to.length);
    for (let u=0;u<this.n;u++) for (let i=0;i<this.adj[u].length;i++) {
      const e=this.adj[u][i], p=this.off[u]+i; this.to[p]=e.to; this.weights[p]=e.weight; this.ids[p]=e.id;
    }
    this.heads = new Int32Array(maxW+1); this.next = new Int32Array(this.n); this.prev = new Int32Array(this.n);
    this.centrality = new Float64Array(this.n); this.traffic = new Float64Array(this.roads.length); this.heap = new Heap(this.n);
  }
  static key(u: number,v: number): string { return u<v ? `${u}:${v}` : `${v}:${u}`; }
  weight(u: number,v: number): number { return this.adj[u].find(e=>e.to===v)?.weight ?? Infinity; }
  /** Circular Dial queue with removal on decrease-key; capacity is N, independent of degree. */
  dijkstra(source: number, blocked = new Set<number>(), goal = -1, cap = Infinity): SearchResult {
    const distance = new Float64Array(this.n).fill(Infinity), first = new Int32Array(this.n).fill(-1), parent = new Int32Array(this.n).fill(-1), order: number[]=[];
    const {heads,next,prev} = this, C=heads.length;
    heads.fill(-1); next.fill(-1); prev.fill(-1); heads[0]=source; distance[source]=0;
    let pending=1, current=0;
    while (pending && current<=cap) {
      const b=current%C, u=heads[b];
      if (u<0) { current++; continue; }
      heads[b]=next[u]; if(next[u]>=0) prev[next[u]]=-1;
      pending--; order.push(u);
      if(u===goal) break;
      for(let p=this.off[u];p<this.off[u+1];p++) {
        if(blocked.has(this.ids[p])) continue;
        const v=this.to[p], nd=current+this.weights[p], old=distance[v];
        if(nd>=old || nd>cap) continue;
        if(Number.isFinite(old)) {
          if(prev[v]<0) heads[old%C]=next[v]; else next[prev[v]]=next[v];
          if(next[v]>=0) prev[next[v]]=prev[v];
        } else pending++;
        distance[v]=nd; parent[v]=u; first[v]=u===source?v:first[u];
        const nb=nd%C; prev[v]=-1; next[v]=heads[nb]; if(next[v]>=0) prev[next[v]]=v; heads[nb]=v;
      }
    }
    return {distance,first,parent,order};
  }
  distance(u: number,v: number): number {
    if(!this.distances[u]) this.distances[u]=this.dijkstra(u).distance;
    return this.distances[u][v];
  }
  prepare(landmarks=48): void {
    for(let s=0;s<this.n;s++) this.distance(s,s);
    this.centrality.fill(0); this.traffic.fill(0);
    // Weighted Brandes accounts for ALL equal shortest paths, not an arbitrary tree.
    const sources:number[]=[], nearest=new Float64Array(this.n).fill(Infinity);
    let source=0;
    for(let k=0;k<Math.min(landmarks,this.n);k++) {
      sources.push(source); const ds=this.distances[source]; let far=0;
      for(let v=0;v<this.n;v++) { nearest[v]=Math.min(nearest[v],ds[v]); if(nearest[v]>nearest[far]) far=v; }
      source=far;
    }
    for(const s of sources) {
      const {distance:d,order}=this.dijkstra(s), sigma=new Float64Array(this.n), delta=new Float64Array(this.n); sigma[s]=1;
      for(const v of order) if(v!==s) for(const e of this.adj[v]) if(d[e.to]+e.weight===d[v]) sigma[v]+=sigma[e.to];
      for(let i=order.length-1;i>0;i--) {
        const v=order[i]; if(!sigma[v]) continue;
        for(const e of this.adj[v]) if(d[e.to]+e.weight===d[v]) {
          const contribution=sigma[e.to]/sigma[v]*(1+delta[v]); delta[e.to]+=contribution; this.traffic[e.id]+=contribution;
        }
        this.centrality[v]+=delta[v];
      }
    }
    const nm=Math.max(1,...this.centrality), em=Math.max(1,...this.traffic);
    for(let v=0;v<this.n;v++) this.centrality[v]/=nm;
    for(let e=0;e<this.traffic.length;e++) this.traffic[e]/=em;
  }
  /** Iterative Tarjan; re-run after every removal. */
  bridges(blocked = new Set<number>()): Uint8Array {
    const disc=new Int32Array(this.n).fill(-1), low=new Int32Array(this.n), parent=new Int32Array(this.n).fill(-1), edge=new Int32Array(this.n).fill(-1), ptr=this.off.slice(), stack:number[]=[], result=new Uint8Array(this.roads.length);
    let clock=0;
    for(let root=0;root<this.n;root++) {
      if(disc[root]>=0) continue;
      disc[root]=low[root]=clock++; stack.push(root);
      while(stack.length) {
        const u=stack[stack.length-1];
        if(ptr[u]===this.off[u+1]) {
          stack.pop(); const p=parent[u];
          if(p>=0) { if(low[u]>disc[p]) result[edge[u]]=1; low[p]=Math.min(low[p],low[u]); }
          continue;
        }
        const s=ptr[u]++, v=this.to[s], id=this.ids[s];
        if(id===edge[u] || blocked.has(id)) continue;
        if(disc[v]>=0) { low[u]=Math.min(low[u],disc[v]); continue; }
        parent[v]=u; edge[v]=id; disc[v]=low[v]=clock++; stack.push(v);
      }
    }
    return result;
  }
  search(source:number, penalty:(u:number,e:Edge)=>number, legal:Set<number>, limit=this.n):SearchResult {
    const distance=new Float64Array(this.n).fill(Infinity), first=new Int32Array(this.n).fill(-1), parent=new Int32Array(this.n).fill(-1), settled=new Uint8Array(this.n), order:number[]=[];
    const heap=this.heap; heap.reset(); distance[source]=0; heap.push(source,0);
    while(heap.size && order.length<limit) {
      const u=heap.pop(); settled[u]=1; order.push(u);
      for(const e of this.adj[u]) {
        if(settled[e.to] || (u===source && !legal.has(e.to))) continue;
        const extra=penalty(u,e); if(!Number.isFinite(extra)||extra<0) throw new Error('invalid penalty');
        const nd=distance[u]+e.weight+extra;
        if(nd>=distance[e.to]) continue;
        distance[e.to]=nd; parent[e.to]=u; first[e.to]=u===source?e.to:first[u]; heap.push(e.to,nd);
      }
    }
    for(let v=0;v<this.n;v++) if(!settled[v]) distance[v]=Infinity;
    return {distance,first,parent,order};
  }
}
