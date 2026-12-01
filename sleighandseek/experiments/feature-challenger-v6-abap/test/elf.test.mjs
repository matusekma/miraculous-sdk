import test from 'node:test';import assert from 'node:assert/strict';
import {Graph} from '../../feature-challenger-v6/src/graph.ts';
import {ElfController} from '../../feature-challenger-v6/src/elf.ts';
import {featureConfig} from '../../feature-challenger-v6/src/generated/feature-config.ts';
import {instance,call,decode,createGraph,position} from '../runtime.mjs';
const at=(idx,node)=>({idx,node,transit:null});
const carrying=c=>Object.entries(c).map(([idx,gifts])=>({idx:Number(idx),gifts}));
test('Elf decisions and persistent state match through cargo changes, pursuit and fallback',async()=>{
 for(let seed=0;seed<12;seed++){
  const n=8,raw=Object.fromEntries(Array.from({length:n},(_,i)=>[i,{}]));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(j===i+1||(i+j+seed)%4===0)raw[i][j]=raw[j][i]=1+(i*j+seed)%5;
  const g=new Graph(raw);g.prepare();const h=await createGraph(raw);
  const destinations={0:3,1:6,2:7,3:5,4:2};
  const a=new ElfController(g,g,destinations,200,featureConfig.elf),b=await instance('ZCL_ELF',{graph:h,hunter:h,dests:Object.entries(destinations).map(([gid,node])=>({gid:Number(gid),node})),t_max:200});
  for(let tick=0;tick<45;tick++){
   const elves=[at(9,(tick+seed)%n),at(2,(tick*3+seed)%n)];
   const goblins=seed===0?[]:[{...at(4,(tick*2+seed+1)%n),destroy_timer:tick%9===0?2:0,dwell:0}];
   if(tick%7===0&&goblins.length){const g=goblins[0],to=Number(Object.keys(raw[g.node])[0]);g.transit={frm:g.node,to,weight:raw[g.node][to],progress:0};g.node=null;}
   const cargo={9:tick<20?[0,1,2]:tick<30?[1,2]:[],2:tick<10?[]:[3,4]};
   const obs={tick:tick*4,score:Math.floor(tick/10),elves,goblins,my:[...elves].reverse().map(e=>({...e,legal_targets:Object.keys(raw[e.node]).map(Number).reverse()})),carrying:cargo,gifts:[],roadblocks:[]};
   const expected=a.moves(obs),actual=decode(await call(b,'moves',{obs:{tick:obs.tick,score:obs.score,elves:elves.map(position),goblins:goblins.map(position),my:obs.my.map(position),carrying:carrying(cargo)}})).map(x=>x===-1?null:x);
   assert.deepEqual(actual,expected,`seed=${seed} tick=${tick}`);
   assert.equal(decode(b.aggression),a.aggression);assert.equal(decode(b.expansions),a.expansions);assert.equal(decode(b.truncated),a.truncated);
   assert.deepEqual(decode(b.memory),[...a.memory].map(([idx,m])=>({idx,nodes:m.nodes,cargo:m.cargo,last_progress:m.lastProgress,target:m.target})));
   assert.deepEqual(decode(b.modes),[...a.modes].map(([idx,value])=>({idx,value})));
  }
 }
});
