import assert from 'node:assert/strict';
import {Strategy} from '../src/strategy.ts';
import type {Static,Observation} from '../src/types.ts';

const n=1500, raw:Static['graph']={};
for(let u=0;u<n;u++) raw[u]={};
const add=(u:number,v:number,w:number)=>{raw[u][v]=raw[v][u]=w;};
for(let u=0;u<n;u++) {
  if(u%50<49) add(u,u+1,1+(u%7===0?15:0));
  if(u+50<n) add(u,u+50,1+(u%13===0?11:0));
}
// High-degree hub disproves the plan's assumed degree <= 12; storage must follow actual edges.
for(let v=2;v<100;v+=2) add(0,v,1+v%16);
const dest=Object.fromEntries(Array.from({length:600},(_,i)=>[i,2*i+1]));
const report:unknown[]=[];
for(const side of ['elf','goblin'] as const) {
  const stat:Static={side,graph:raw,n_nodes:n,my_units:Array.from({length:side==='elf'?4:32},(_,i)=>i),t_max:2500,destroy_ticks:3,goblin_max_dwell:3,n_roadblocks:30,n_slow_tiles:100,slow_ticks:16,...(side==='elf'?{gift_dests:dest}:{})};
  let start=performance.now();const s=new Strategy(stat),ready=performance.now()-start;
  const carrying=Object.fromEntries(Array.from({length:4},(_,e)=>[e,Array.from({length:150},(_,i)=>e*150+i)]));
  const goblinStarts=Array.from({length:32},(_,i)=>(i*47+30)%n);
  start=performance.now();
  if(side==='elf') {
    s.loadout({gift_ids:Array.from({length:600},(_,i)=>i),n_elves:4});
    s.elfStarts({n_elves:4,carrying,goblin_starts:goblinStarts,roadblocks:[[0,1]],default_starts:[0,100,200,300],slow_tiles:[]});
  } else s.goblinSetup({n_goblins:32,n_elves:4,n_roadblocks:30,default_starts:goblinStarts,slow_tiles:[7,8,9,102,140]});
  const draft=performance.now()-start,times:number[]=[];
  for(let tick=0;tick<100;tick++) {
    const elves=Array.from({length:4},(_,idx)=>({idx,node:(idx*350+tick*11)%n,transit:null}));
    const goblins=Array.from({length:32},(_,idx)=>({idx,node:(idx*47+30+tick*7)%n,transit:null,destroy_timer:idx%5===0?2:0,dwell:tick%4}));
    const chosen=side==='elf'?elves:goblins;
    const obs:Observation={tick:tick*2,score:0,elves,goblins,gifts:[],carrying,roadblocks:[[0,1]],slow_tiles:[],my:chosen.map(u=>({...u,legal_targets:Object.keys(raw[u.node]).map(Number).filter(v=>side!=='elf'||!((u.node===0&&v===1)||(u.node===1&&v===0)))}))};
    if(side==='goblin') {Object.defineProperty(obs,'carrying',{get(){throw Error('secret');}});Object.defineProperty(obs,'gifts',{get(){throw Error('secret');}});}
    start=performance.now();const moves=s.moves(obs);times.push(performance.now()-start);
    assert.equal(moves.length,chosen.length);
    for(let i=0;i<moves.length;i++) assert.ok(moves[i]===null||obs.my[i].legal_targets.includes(moves[i]!));
  }
  times.sort((a,b)=>a-b);
  const row={side,ready_ms:ready,draft_total_ms:draft,actions:times.length,p50_ms:times[49],p95_ms:times[94],max_ms:times[99],rss_bytes:process.memoryUsage().rss};report.push(row);
  assert.ok(ready<5000&&draft<5000,JSON.stringify(row));
  assert.ok(times[99]<100,JSON.stringify(row));
  assert.ok(process.memoryUsage().rss<512*1024*1024);
}
console.log(JSON.stringify({node:process.version,nodes:n,gifts:600,elves:4,goblins:32,hub_degree:Object.keys(raw[0]).length,report},null,2));
