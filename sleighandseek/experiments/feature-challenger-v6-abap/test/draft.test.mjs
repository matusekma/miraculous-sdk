import test from 'node:test';
import assert from 'node:assert/strict';
import { Graph } from '../../feature-challenger-v6/src/graph.ts';
import { insertionRoutes, coverage, detourBlocks } from '../../feature-challenger-v6/src/draft.ts';
import { call, createGraph, classes, decode } from '../runtime.mjs';
test('draft insertion, coverage and detour choices preserve exact order',async()=>{
 for(let size=2;size<=12;size++){
  const raw=Object.fromEntries(Array.from({length:size},(_,i)=>[i,{}]));
  for(let i=0;i<size;i++)for(let j=i+1;j<size;j++)if(j===i+1||(i+j)%3===0){raw[i][j]=raw[j][i]=1+(i*j)%5;}
  const a=new Graph(raw);a.prepare();const b=await createGraph(raw);
  for(let count=1;count<=4;count++){
   const gifts=Array.from({length:size+2},(_,i)=>i).reverse(), destinations=Object.fromEntries(gifts.map(g=>[g,(g*7)%size]));
   const expected=insertionRoutes(a,gifts,destinations,count,0.55);
   const actual=decode(await call(classes.ZCL_DRAFT,'insertion_routes',{graph:b,gifts,dests:Object.entries(destinations).map(([gid,node])=>({gid:Number(gid),node})),count,balance:0.55}));
   assert.deepEqual(Object.fromEntries(actual.map(r=>[r.idx,r.gifts])),expected);
   assert.deepEqual(decode(await call(classes.ZCL_DRAFT,'coverage',{graph:b,count})),coverage(a,count));
   assert.deepEqual(decode(await call(classes.ZCL_DRAFT,'detour_blocks',{graph:b,count,shortlist:70})).map(r=>[r.u,r.v]),detourBlocks(a,count,70));
  }
 }
});
