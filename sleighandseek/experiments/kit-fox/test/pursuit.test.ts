import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {GoblinController} from '../src/goblin.ts';
import {assign} from '../src/assignment.ts';

test('rectangular hunter assignment is globally minimal on small matrices',()=>{
  for(const costs of [[[8,1,4],[1,8,3]],[[9,2,7],[6,4,3],[5,8,1]]]) {
    const got=assign(costs);assert.equal(new Set(got).size,costs.length);
    let best=Infinity;
    function solve(row:number,used:Set<number>,cost:number){if(row===costs.length){best=Math.min(best,cost);return;}for(let j=0;j<costs[0].length;j++)if(!used.has(j)){used.add(j);solve(row+1,used,cost+costs[row][j]);used.delete(j);}}
    solve(0,new Set(),0);assert.equal(got.reduce((sum,col,i)=>sum+costs[i][col],0),best);
  }
});

test('interception tasks exclude proven-empty Elves and remain bounded',()=>{
  const graph=new Graph({0:{1:1,3:1},1:{0:1,2:1},2:{1:1,3:1},3:{0:1,2:1}});graph.prepare();
  const c=new GoblinController(graph,graph,3);
  const obs={tick:0,score:0,elves:[{idx:0,node:0,transit:null},{idx:1,node:2,transit:null}],goblins:[{idx:0,node:1,transit:null,destroy_timer:0,dwell:0}],my:[{idx:0,node:1,transit:null,legal_targets:[0,2]}]};
  c.beliefs.empty.add(0);c.moves(obs);
  const tasks=c.tasks({...obs,elves:obs.elves.filter(e=>!c.beliefs.empty.has(e.idx))});
  assert.ok(tasks.every(t=>t.elf===1));assert.ok(tasks.length<=25);
  assert.deepEqual(c.moves({...obs,tick:1}),[2]);
});
