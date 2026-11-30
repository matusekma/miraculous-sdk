import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {TacticalSearch} from '../src/tactical-search.ts';

test('contact search rejects an immediate last-gift interception in favor of the safe exit',()=>{
  const raw={0:{1:1,3:1},1:{0:1,2:1,6:1},2:{1:1},3:{0:1,4:1},4:{3:1,5:1},5:{4:1,6:1},6:{5:1,1:1}};
  const graph=new Graph(raw);graph.prepare();const search=new TacticalSearch(graph,graph,{0:1},3,3);
  const unit={idx:0,node:0,transit:null,legal_targets:[1,3]},g={idx:0,node:2,transit:null,destroy_timer:0,dwell:0};
  const result=search.choose(unit,[0],[g],1,20);
  assert.equal(result.move,3);assert.ok(result.steps>0&&result.steps<=500);
});

test('no nearby hunters preserves baseline and inputs are immutable',()=>{
  const graph=new Graph({0:{1:1},1:{0:1,2:1},2:{1:1}});graph.prepare();
  const search=new TacticalSearch(graph,graph,{0:2},3,3),unit={idx:0,node:0,transit:null,legal_targets:[1]},gifts=[0];
  const result=search.choose(unit,gifts,[],1,20);
  assert.equal(result.move,1);assert.equal(result.steps,0);assert.deepEqual(gifts,[0]);assert.equal(unit.node,0);
});
