import test from 'node:test';import assert from 'node:assert/strict';
import {Graph} from '../../feature-challenger-v6/src/graph.ts';
import {countBits,timedRoutes,goblinETA,certainFirstCatches} from '../../feature-challenger-v6/src/timed-routing.ts';
import {classes,call,decode,createGraph,position} from '../runtime.mjs';
const at=(idx,node,timer=0)=>({idx,node,transit:null,destroy_timer:timer,dwell:0});
test('signed 32-bit masks match including bit 31 and wrapping hunter indices',async()=>{
 for(const mask of [0,1,2,3,255,65535,-1,-2147483648,2147483647,0x55555555])
  assert.equal(decode(await call(classes.ZCL_TIMED,'count_bits',{mask})),countBits(mask));
 for(let i=0;i<65;i++)assert.equal(decode(await call(classes.ZCL_TIMED,'add_bit',{mask:0,index:i})),1<<i);
});
test('timed fields, masks and first roads match with transit, timers, limits and reversals',async()=>{
 const raw={0:{1:1,3:3},1:{0:1,2:2,4:1},2:{1:2,5:1},3:{0:3,4:1},4:{1:1,3:1,5:2},5:{2:1,4:2}};
 const a=new Graph(raw);a.prepare();const b=await createGraph(raw);
 const hunters=[at(0,3),{idx:1,node:null,transit:{frm:1,to:0,progress:1,weight:2},destroy_timer:0,dwell:0},at(2,5,2)];
 const config={catch:6,horizon:8,slack:2,escape:12,trap:1,policy:'finite-loss-breakthrough'};
 for(let source=0;source<6;source++)for(let limit=0;limit<=6;limit++)for(const reversal of [0,1.5,8]){
  const legal=a.adj[source].map(e=>e.to).reverse(),back=legal[0]??-1;
  const expected=timedRoutes(a,a,hunters,source,new Set(legal),back,reversal,config,limit);
  const actual=decode(await call(classes.ZCL_TIMED,'routes',{graph:b,hunter:b,goblins:hunters.map(position),source,legal,back,reversal,limit}));
  for(const key of ['cost','time','mask','first'])assert.deepEqual(actual[key],[...expected[key]]);assert.equal(actual.expansions,expected.expansions);
  for(const next of legal)assert.equal(decode(await call(classes.ZCL_TIMED,'first_catches',{source,next,goblins:hunters.map(position),weight:a.weight(source,next)})),certainFirstCatches(source,next,hunters,a.weight(source,next)));
 }
});
