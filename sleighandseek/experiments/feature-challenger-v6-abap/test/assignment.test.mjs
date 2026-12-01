import test from 'node:test';import assert from 'node:assert/strict';
import {assign} from '../../feature-challenger-v6/src/assignment.ts';
import {ArrivalEnvelope} from '../../feature-challenger-v6/src/arrival-envelope.ts';
import {call,classes,decode,instance} from '../runtime.mjs';
test('exhaustive rectangular assignment ties and negative costs',async()=>{
 const domains=[[0,0,1],[1,1,3],[1,2,3],[1,3,3],[2,2,3],[2,3,3],[3,3,2]];
 for(const [rows,columns,base] of domains)for(let code=0;code<base**(rows*columns);code++){
  let bits=code;const costs=Array.from({length:rows},()=>Array.from({length:columns},()=>{const v=bits%base-1;bits=Math.floor(bits/base);return v;}));
  const actual=decode(await call(classes.ZCL_ASSIGNMENT,'assign',{costs:costs.map(values=>({values}))}));
  assert.deepEqual(actual,assign(costs));
 }
});
test('two-minimum envelope matches reference through ties and updates',async()=>{
 for(const count of [0,1,2,8,32]){
  const rows=Array.from({length:count},(_,i)=>Float64Array.from({length:7},(_,n)=>(i*3+n)%7));
  const a=new ArrivalEnvelope(rows,7),b=await instance('ZCL_ENVELOPE',{rows:rows.map(r=>({values:[...r]})),size:7});
  for(let step=0;step<20;step++){
   assert.deepEqual(decode(b.minimum),[...a.minimum]);assert.deepEqual(decode(b.second),[...a.second]);assert.deepEqual(decode(b.owner),[...a.owner]);
   for(let i=0;i<count;i++){const out=new Float64Array(7);a.excluding(i,out);assert.deepEqual(decode(await call(b,'excluding',{index:i,size:7})),[...out]);}
   if(count){const distances=Float64Array.from({length:7},(_,n)=>(step*17+n*3)%13);a.update(step%count,distances,step%4);await call(b,'update',{index:step%count,distance:[...distances],delay:step%4});}
  }
 }
});
