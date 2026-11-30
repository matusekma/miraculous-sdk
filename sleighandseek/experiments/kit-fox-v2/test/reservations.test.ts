import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {GoblinController} from '../src/goblin.ts';

test('a locked catcher is unavailable to Hungarian assignment; another hunter fills the chase',()=>{
  const graph=new Graph({0:{1:1},1:{0:1,2:1},2:{1:1,3:1},3:{2:1,4:1},4:{3:1}});graph.prepare();
  const c=new GoblinController(graph,graph,3);
  const obs={tick:0,score:0,elves:[{idx:0,node:1,transit:null}],goblins:[0,4].map((node,idx)=>({idx,node,transit:null,destroy_timer:0,dwell:0})),my:[{idx:0,node:0,transit:null,legal_targets:[1]},{idx:1,node:4,transit:null,legal_targets:[3]}]};
  c.beliefs.observe(obs);c.observe(obs);
  const tasks=c.tasks(obs), allocation=c.assignTasks(obs,tasks,new Set([0]));
  assert.ok(!allocation.has(0),'catcher must not occupy a theoretical forecast slot');
  assert.equal(allocation.get(1)?.node,1);
  assert.deepEqual(c.moves(obs),[1,3]);
});

test('all hunters reserved is a valid empty assignment, not an empty-matrix failure',()=>{
  const graph=new Graph({0:{1:1},1:{0:1}});graph.prepare();const c=new GoblinController(graph,graph,3);
  const obs={tick:0,score:0,elves:[{idx:0,node:1,transit:null}],goblins:[{idx:0,node:0,transit:null,destroy_timer:0,dwell:0}],my:[{idx:0,node:0,transit:null,legal_targets:[1]}]};
  c.beliefs.observe(obs);c.observe(obs);
  assert.equal(c.assignTasks(obs,c.tasks(obs),new Set([0])).size,0);
  assert.deepEqual(c.moves(obs),[1]);
});
