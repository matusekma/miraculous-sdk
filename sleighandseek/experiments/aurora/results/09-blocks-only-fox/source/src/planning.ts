/** Discounted two-delivery continuation. Replanned at every node; no claimed tour optimality.
 * Shortlist keeps work at O(cargo log cargo + 6 * cargo), rather than enumerating full gift tours. */
export function continuationCost(first:number, goals:number[], D:ArrayLike<number>[]):number {
  const next=goals.filter(x=>x!==first).sort((a,b)=>D[first][a]-D[first][b]||a-b).slice(0,6);
  if(!next.length) return 0;
  let best=Infinity;
  for(const second of next) {
    let onward=Infinity;
    for(const third of goals) if(third!==first && third!==second) onward=Math.min(onward,D[second][third]);
    best=Math.min(best,0.45*D[first][second]+0.2*(Number.isFinite(onward)?onward:0));
  }
  return best;
}

/** A previously visited node cannot still hold this Elf's undelivered gift.
 * Retain corridor value: it can still be a route to a different destination. */
export function deliveryPotential(visited:boolean):number { return visited ? 0.2 : 1; }

/** Smoothed reachable territory: gradient remains when an Elf is narrowly contained. */
export function territoryValue(lead:number, arrival:number):number {
  return Math.max(0,Math.min(1,(lead+4)/8))*24/(24+Math.max(0,arrival));
}
