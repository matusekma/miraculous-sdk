// JSON structure conversion and message dispatch only; no strategy calculations.
import {instance,call,decode,position,classes} from './runtime.mjs';
const entries=(obj)=>Object.entries(obj??{});
const roads=(items)=> (items??[]).map(([u,v])=>({u,v}));
const cargo=(items)=>entries(items).map(([idx,gifts])=>({idx:Number(idx),gifts}));
export function observation(obs,side){
 return {tick:obs.tick,score:obs.score,my:obs.my.map(position),elves:obs.elves.map(position),goblins:obs.goblins.map(position),carrying:side==='elf'?cargo(obs.carrying):[]};
}
function draft(view){
 return {...view,carrying:cargo(view.carrying),roadblocks:roads(view.roadblocks)};
}
export class AbapBot {
 finished=false;
 async handle(message){
  if(this.finished)return;
  switch(message.type){
   case 'init':{
    const s=message.static;this.side=s.side;
    this.strategy=await instance('ZCL_STRATEGY',{stat:{side:s.side,n_nodes:Object.keys(s.graph).length,
     raw:entries(s.graph).flatMap(([u,row])=>entries(row).map(([v,weight])=>({u:Number(u),v:Number(v),weight}))),
     t_max:s.t_max,goblin_max_dwell:s.goblin_max_dwell,slow_ticks:s.slow_ticks??1,
     destinations:s.side==='elf'?entries(s.gift_dests).map(([gid,node])=>({gid:Number(gid),node})):[]}});
    return {type:'ready',name:'V6 compiled timed delivery and territory pursuit'};
   }
   case 'loadout':{
    const rows=decode(await call(this.strategy,'loadout',{view:draft(message.view)}));
    return {type:'loadout',loadout:Object.fromEntries(rows.map(r=>[r.idx,r.gifts]))};
   }
   case 'slow_tiles':return {type:'slow_tiles',tiles:decode(await call(this.strategy,'slow_tiles'))};
   case 'goblin_setup':{
    const setup=decode(await call(this.strategy,'goblin_setup',{view:draft(message.view)}));
    return {type:'goblin_setup',starts:setup.starts,roadblocks:setup.roadblocks.map(r=>[r.u,r.v])};
   }
   case 'elf_starts':return {type:'elf_starts',starts:decode(await call(this.strategy,'elf_starts',{view:draft(message.view)}))};
   case 'obs':return {type:'action',tick:message.obs.tick,moves:decode(await call(this.strategy,'moves',{obs:observation(message.obs,this.side)})).map(x=>x===-1?null:x)};
   case 'game_over':this.finished=true;return;
  }
 }
 async fallback(obs){return {type:'action',tick:obs.tick,moves:decode(await call(classes.ZCL_STRATEGY,'fallback',{obs:{my:obs.my.map(position)}})).map(x=>x===-1?null:x)};}
}
