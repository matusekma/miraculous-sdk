import test from 'node:test';import assert from 'node:assert/strict';
import {Graph} from '../../feature-challenger-v6/src/graph.ts';
import {GoblinController,crossedDuringTick} from '../../feature-challenger-v6/src/goblin.ts';
import {featureConfig} from '../../feature-challenger-v6/src/generated/feature-config.ts';
import {call,instance,decode,createGraph,classes,position} from '../runtime.mjs';
const at=(idx,node)=>({idx,node,transit:null});
const road=(idx,frm,to,progress,weight=4)=>({idx,node:null,transit:{frm,to,progress,weight}});
test('public crossing evidence matches exhaustive progress and endpoints on a 4-tick road',async()=>{
 const states=(idx,frm,to)=>[at(idx,frm),...Array.from({length:5},(_,i)=>road(idx,frm,to,i)),at(idx,to)];
 const a=states(0,0,1),b=states(4,1,0);
 for(const before_elf of a)for(const elf of a)for(const before_goblin of b)for(const goblin of b)
  assert.equal(decode(await call(classes.ZCL_GOBLIN,'crossed',{before_elf:position(before_elf),elf:position(elf),before_goblin:position(before_goblin),goblin:position(goblin)})),crossedDuringTick(before_elf,elf,before_goblin,goblin));
});
test('Goblin forecast, decisions and full persistent state match across public histories',async()=>{
 for(let seed=0;seed<15;seed++){
  const n=9,raw=Object.fromEntries(Array.from({length:n},(_,i)=>[i,{}]));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(j===i+1||(i+j+seed)%4===0)raw[i][j]=raw[j][i]=1+(i*j+seed)%5;
  const aGraph=new Graph(raw);aGraph.prepare();const bGraph=await createGraph(raw);
  const a=new GoblinController(aGraph,aGraph,400,3,featureConfig.goblin),b=await instance('ZCL_GOBLIN',{graph:bGraph,evader:bGraph,t_max:400,max_dwell:3});
  for(let tick=0;tick<25;tick++){
   const elves=Array.from({length:1+seed%5},(_,i)=>at(i*3,(tick*(i+1)+seed)%n));
   const goblins=Array.from({length:seed%5},(_,i)=>({...at(i*2+1,(tick*(i+2)+seed+2)%n),destroy_timer:(tick+i)%11===0?2:0,dwell:(tick+i)%4}));
   if(tick%6===0&&goblins.length){const g=goblins[0],to=Number(Object.keys(raw[g.node])[0]);g.transit={frm:g.node,to,weight:raw[g.node][to],progress:0};g.node=null;}
   const obs={tick,score:Math.floor(tick/6),elves,goblins,my:[...goblins].reverse().map(g=>({...g,legal_targets:g.node===null?[]:Object.keys(raw[g.node]).map(Number).reverse()}))};
   const abapObs={tick,score:obs.score,elves:elves.map(position),goblins:goblins.map(position),my:obs.my.map(position)};
   assert.deepEqual(decode(await call(b,'moves',{obs:abapObs})).map(x=>x===-1?null:x),a.moves(obs),`seed=${seed} tick=${tick}`);
   assert.equal(decode(b.last_score),a.lastScore);assert.deepEqual(decode(b.empty),[...a.empty]);
   assert.deepEqual(decode(b.tracks),[...a.tracks].map(([idx,t])=>({idx,nodes:t.nodes,visits:[...t.visits].map(([node,count])=>({node,count})),last_score_tick:t.lastScoreTick})));
   assert.deepEqual(decode(b.previous_tasks),[...a.previousTasks].map(([idx,node])=>({idx,node})));
   assert.deepEqual(decode(b.modes),[...a.modes].map(([idx,value])=>({idx,value})));
   assert.deepEqual(decode(b.territory_nodes).map(r=>r.values),a.territoryNodes.map(r=>[...r]));
   assert.deepEqual(decode(b.territory_other),[...a.territoryOther]);
   assert.deepEqual(decode(await call(b,'tasks',{obs:abapObs})),a.tasks(obs));
  }
 }
});
