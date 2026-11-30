import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { Strategy } from "../src/strategy.ts";
import type { Observation, Static } from "../src/types.ts";

test("1500-node, 4-Elf, 32-Goblin workload stays below action and setup deadlines", () => {
  const n = 1500, width = 50;
  const graph: Record<string, Record<string, number>> = Object.fromEntries(Array.from({length:n},(_,i)=>[i,{}]));
  for (let u=0;u<n;u++) for (const v of [u % width < width-1 ? u+1 : -1,u+width]) {
    if (v<0 || v>=n) continue;
    const w = u % 7 === 0 ? 12 : 1;
    graph[u][v]=w; graph[v][u]=w;
  }
  const gift_dests = Object.fromEntries(Array.from({length:600},(_,i)=>[i,i*2]));
  const stat: Static = {side:"elf",graph,gift_dests,n_nodes:n,my_units:[0,1,2,3],t_max:2000,
    destroy_ticks:3,goblin_max_dwell:3,n_roadblocks:30,n_slow_tiles:60,slow_ticks:12};
  const began = performance.now(), elf = new Strategy(stat), init = performance.now()-began;
  const cargo = elf.loadout({gift_ids:Array.from({length:600},(_,i)=>i),n_elves:4});
  let start = performance.now();
  elf.elfStarts({n_elves:4,carrying:cargo,goblin_starts:[1250,1300,1400,1499],roadblocks:[],default_starts:[1201,1251,1301,1351]});
  const elfDraft = performance.now()-start;
  start = performance.now();
  const goblin = new Strategy({...stat,side:"goblin",gift_dests:undefined,my_units:Array.from({length:32},(_,i)=>i)});
  const goblinInit = performance.now()-start;
  start = performance.now();
  goblin.goblinSetup({n_elves:4,n_goblins:32,n_roadblocks:30,default_starts:Array.from({length:32},(_,i)=>i*40)});
  const goblinDraft = performance.now()-start;
  const times: Record<string,number[]> = {elf:[],goblin:[]};
  for (let tick=0;tick<100;tick++) {
    const elves = Array.from({length:4},(_,idx)=>({idx,node:1201+(idx*50+tick)%299,transit:null}));
    const goblins = Array.from({length:32},(_,idx)=>({idx,node:(idx*43+tick*3)%n,transit:null,destroy_timer:0,dwell:3}));
    for (const side of ["elf","goblin"] as const) {
      const strategy = side==="elf"?elf:goblin;
      const units = side==="elf"?elves:goblins;
      const obs: Observation = {tick,score:0,elves,goblins,my:units.map(u=>({...u,legal_targets:Object.keys(graph[u.node]).map(Number)})),
        gifts:[],roadblocks:[],...(side==="elf"?{carrying:cargo}:{})};
      start = performance.now();
      const moves = strategy.moves(obs);
      times[side].push(performance.now()-start);
      moves.forEach((move,i)=>assert.ok(move===null || obs.my[i].legal_targets.includes(move)));
      if (side==="elf") assert.ok(elf.elf!.expansions<=6000);
    }
  }
  const maxima = {elf:Math.max(...times.elf),goblin:Math.max(...times.goblin)};
  const warnings = Object.entries(times).flatMap(([side,values])=>values.flatMap((ms,tick)=>ms>=90?[{side,tick,ms}]:[]));
  console.log(JSON.stringify({timing:{init,goblinInit,elfDraft,goblinDraft,maxima,warnings,rss:process.memoryUsage().rss}}));
  assert.ok(Math.max(init,goblinInit,elfDraft,goblinDraft)<5000);
  assert.ok(Math.max(maxima.elf,maxima.goblin)<100);
  assert.ok(process.memoryUsage().rss<512*1024*1024);
});
