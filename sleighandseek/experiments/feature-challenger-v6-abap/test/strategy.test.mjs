import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {Strategy} from '../../feature-challenger-v6/src/strategy.ts';
import {AbapBot} from '../adapter.mjs';
const graph={0:{1:1,3:2},1:{0:1,2:2,4:3},2:{1:2,5:2},3:{0:2,4:1},4:{1:3,3:1,5:1},5:{2:2,4:1}};
function stat(side){return {side,graph,n_nodes:6,my_units:side==='elf'?[7,1]:[4,2],t_max:200,destroy_ticks:3,goblin_max_dwell:3,n_roadblocks:1,slow_ticks:8,...side==='elf'?{gift_dests:{2:2,9:5,10:1,15:4}}:{}};}
test('full draft phases match for both sides, snow and roadblocks',async()=>{
 for(let size=4;size<=14;size++)for(let team=1;team<=4;team++){
  const graph=Object.fromEntries(Array.from({length:size},(_,i)=>[i,{}]));for(let i=0;i<size;i++)for(let j=i+1;j<size;j++)if(j===i+1||(i+j)%3===0)graph[i][j]=graph[j][i]=1+(i*j)%4;
  const dests={0:size-1,1:1,2:2,3:size-2,4:size-1};
  const elfStat={...stat('elf'),graph,n_nodes:size,gift_dests:dests},gobStat={...stat('goblin'),graph,n_nodes:size};
  const ea=new Strategy(elfStat),ga=new Strategy(gobStat),eb=new AbapBot(),gb=new AbapBot();
  await eb.handle({type:'init',static:elfStat});await gb.handle({type:'init',static:gobStat});
  const lv={n_elves:team,gift_ids:[4,3,2,1,0]},loadout=ea.loadout(lv);assert.deepEqual((await eb.handle({type:'loadout',view:lv})).loadout,loadout);
  assert.deepEqual((await eb.handle({type:'slow_tiles',view:{}})).tiles,ea.slowTiles({}));
  const gv={n_elves:team,n_goblins:2,n_roadblocks:1,default_starts:[0,1],slow_tiles:size%2?[2]:[]};
  const setup=ga.goblinSetup(gv);assert.deepEqual(await gb.handle({type:'goblin_setup',view:gv}),{type:'goblin_setup',...setup});
  const ev={n_elves:team,carrying:loadout,goblin_starts:setup.starts,roadblocks:setup.roadblocks,default_starts:Array(team).fill(0),slow_tiles:gv.slow_tiles};
  assert.deepEqual((await eb.handle({type:'elf_starts',view:ev})).starts,ea.elfStarts(ev));
 }
});
for(const side of ['elf','goblin'])test(`${side} JSONL bytes and lifecycle match original subprocess`,()=>{
 const s=stat(side),messages=[{type:'init',static:s}];
 if(side==='elf')messages.push({type:'loadout',view:{gift_ids:[15,10,9,2],n_elves:2}},{type:'slow_tiles',view:{}},{type:'elf_starts',view:{n_elves:2,carrying:{7:[2,9],1:[10,15]},goblin_starts:[4,1],roadblocks:[],default_starts:[0,3]}});
 else messages.push({type:'goblin_setup',view:{n_elves:2,n_goblins:2,n_roadblocks:0,default_starts:[4,1]}});
 const elves=[{idx:7,node:0,transit:null},{idx:1,node:3,transit:null}],goblins=[{idx:4,node:4,transit:null,dwell:3,destroy_timer:0},{idx:2,node:null,transit:{frm:1,to:2,progress:1,weight:2},dwell:0,destroy_timer:0}];
 for(const tick of [7,8,99])messages.push({type:'obs',obs:{tick,score:0,elves,goblins,my:side==='elf'?[{...elves[1],legal_targets:[0,4]},{...elves[0],legal_targets:[1,3]}]:[{...goblins[1],legal_targets:[]},{...goblins[0],legal_targets:[1,3,5]}],gifts:[],roadblocks:[],...side==='elf'?{carrying:{7:[2,9],1:[10,15]}}:{}}});
 messages.push({type:'game_over',result:{}},{type:'obs',obs:{}});
 const input='\n'+messages.map(m=>JSON.stringify(m)).join('\n\n')+'\n';
 const original=spawnSync(process.execPath,[new URL('../../feature-challenger-v6/bot.ts',import.meta.url).pathname],{input,encoding:'utf8',timeout:10000});
 const port=spawnSync(process.execPath,[new URL('../bot.mjs',import.meta.url).pathname],{input,encoding:'utf8',timeout:10000});
 assert.equal(original.status,0);assert.equal(original.stderr,'');assert.equal(port.status,0);assert.equal(port.stderr,'');assert.equal(port.stdout,original.stdout);
});
test('Goblin adapter never reads private fields',async()=>{
 const bot=new AbapBot(),s=stat('goblin');Object.defineProperty(s,'gift_dests',{get(){throw new Error('private');}});await bot.handle({type:'init',static:s});
 await bot.handle({type:'goblin_setup',view:{n_elves:1,n_goblins:1,n_roadblocks:0,default_starts:[0]}});
 const obs={tick:0,score:0,elves:[{idx:0,node:0,transit:null}],goblins:[{idx:0,node:4,transit:null,dwell:0,destroy_timer:0}],my:[{idx:0,node:4,transit:null,legal_targets:[1,3,5]}]};
 for(const key of ['carrying','gift_dests','gifts'])Object.defineProperty(obs,key,{get(){throw new Error('private');}});
 Object.defineProperty(obs.elves[0],'carry_count',{get(){throw new Error('private');}});
 await bot.handle({type:'obs',obs});
});
