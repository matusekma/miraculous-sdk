import test from 'node:test';
import assert from 'node:assert/strict';
import {continuationCost} from '../src/planning.ts';

const line = (xs:number[]) => xs.map(x=>Float64Array.from(xs.map(y=>Math.abs(x-y))));
test('continuation favors a nearby collection cluster over an isolated gift',()=>{
  const D=line([0,4,5,6,20]);
  assert.ok(continuationCost(1,[1,2,3,4],D) < continuationCost(4,[1,2,3,4],D));
});
test('continuation cannot collect the first or second gift twice',()=>{
  const D=line([0,10,20]);
  assert.equal(continuationCost(0,[0,1,2],D),0.45*10+0.2*10);
  assert.equal(continuationCost(0,[0],D),0);
  assert.equal(continuationCost(0,[0,1],D),0.45*10);
});
