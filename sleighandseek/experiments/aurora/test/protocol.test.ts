import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const graph={'0':{'1':1,'3':2},'1':{'0':1,'2':1},'2':{'1':1,'3':1},'3':{'0':2,'2':1}};
for(const side of ['elf','goblin'])test(`standalone JSONL protocol: ${side}`,()=>{
  const stat={side,graph,n_nodes:4,my_units:[0],t_max:40,n_roadblocks:1,destroy_ticks:3,goblin_max_dwell:3,
    ...(side==='elf'?{gift_dests:{'0':2}}:{})};
  const elf={idx:0,node:0,transit:null},goblin={idx:0,node:3,transit:null,destroy_timer:0,dwell:3};
  const own=side==='elf'?elf:goblin;
  const drafts=side==='elf'?[{type:'loadout',view:{gift_ids:[0],n_elves:1}},
    {type:'slow_tiles',view:{n_slow_tiles:0,slow_ticks:1,n_elves:1,n_goblins:1,carrying:{'0':[0]}}},
    {type:'elf_starts',view:{n_elves:1,carrying:{'0':[0]},goblin_starts:[3],roadblocks:[],default_starts:[0]}}]:
    [{type:'goblin_setup',view:{n_goblins:1,n_elves:1,n_gifts:1,n_roadblocks:0,default_starts:[3]}}];
  const obs={tick:7,score:0,elves:[elf],goblins:[goblin],roadblocks:[],gifts:[{gid:0,status:'carried'}],
    my:[{...own,legal_targets:Object.keys(graph[own.node]).map(Number)}],...(side==='elf'?{carrying:{'0':[0]}}:{})};
  const messages=[{type:'init',static:stat},...drafts,{type:'obs',obs},{type:'game_over',result:{}}];
  const result=spawnSync(process.execPath,[new URL('../bot.ts',import.meta.url).pathname],{
    input:messages.map(m=>JSON.stringify(m)).join('\n')+'\n',encoding:'utf8',timeout:5000});
  assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
  const replies=result.stdout.trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(replies.length,messages.length-1);
  assert.deepEqual(replies.map(r=>r.type),['ready',...drafts.map(d=>d.type),'action']);
  assert.equal(replies.at(-1).tick,7);
  const moves=replies.at(-1).moves;assert.equal(moves.length,1);
  assert.ok(moves[0]===null||obs.my[0].legal_targets.includes(moves[0]));
  if(side==='goblin')assert.notEqual(moves[0],null,'must obey forced dwell');
});
