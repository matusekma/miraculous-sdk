#!/usr/bin/env node
import {createInterface} from 'node:readline';
import {Strategy} from './src/strategy.ts';
import type {Message} from './src/types.ts';
let strategy:Strategy,finished=false;
const input=createInterface({input:process.stdin});
const send=(reply:unknown):void=>{process.stdout.write(JSON.stringify(reply)+'\n');};
input.on('line',(line:string)=>{
  if(finished||!line.trim()) return;
  let m:Message|undefined;
  try {
    m=JSON.parse(line) as Message;
    switch(m.type) {
      case 'init':strategy=new Strategy(m.static);send({type:'ready',name:'Kit Fox v2'});break;
      case 'loadout':send({type:'loadout',loadout:strategy.loadout(m.view)});break;
      case 'slow_tiles':send({type:'slow_tiles',tiles:strategy.slowTiles(m.view)});break;
      case 'goblin_setup':send({type:'goblin_setup',...strategy.goblinSetup(m.view)});break;
      case 'elf_starts':send({type:'elf_starts',starts:strategy.elfStarts(m.view)});break;
      case 'obs':send({type:'action',tick:m.obs.tick,moves:strategy.moves(m.obs)});break;
      case 'game_over':finished=true;input.close();process.stdin.pause();break;
    }
  } catch(error) {
    process.stderr.write(`[${m?.type??'parse'}] ${String(error).slice(0,240)}\n`);
    if(!m) return;
    switch(m.type) {
      case 'obs': if(Number.isInteger(m.obs.tick)) send({type:'action',tick:m.obs.tick,moves:m.obs.my.map(u=>u.node===null?null:strategy?.stat.side==='goblin'?u.legal_targets[0]??null:null)});break;
      case 'loadout': {
        const view=m.view;
        send({type:'loadout',loadout:Object.fromEntries(Array.from({length:view.n_elves},(_,i)=>[i,view.gift_ids.filter((_,j)=>j%view.n_elves===i)]))});break;
      }
      case 'slow_tiles':send({type:'slow_tiles',tiles:[]});break;
      case 'goblin_setup':send({type:'goblin_setup',starts:m.view.default_starts,roadblocks:[]});break;
      case 'elf_starts':send({type:'elf_starts',starts:m.view.default_starts});break;
    }
  }
});
