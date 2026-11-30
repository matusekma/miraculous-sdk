import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Graph} from '../src/graph.ts';
import {GoblinController} from '../src/goblin.ts';
import {PARAMS} from '../src/params.ts';
function forecast(weight:number,transit=false) {
  const raw:Record<string,Record<string,number>>={};for(let i=0;i<21;i++)raw[i]={};
  for(let i=0;i<20;i++)raw[i][i+1]=raw[i+1][i]=weight;
  const graph=new Graph(raw);graph.prepare();const c=new GoblinController(graph,graph,3);
  const obs={tick:0,score:0,elves:[{idx:0,node:transit?null:0,transit:transit?{frm:0,to:1,progress:1,weight}:null}],goblins:[],my:[]};
  c.beliefs.observe(obs);c.observe(obs);
  const previous=PARAMS.timeForecast;PARAMS.timeForecast=true;
  try {return c.tasks(obs);} finally {PARAMS.timeForecast=previous;}
}

test('time horizon looks beyond three cheap edges but never expands past its tick budget',()=>{
  const tasks=forecast(1);assert.ok(tasks.some(t=>t.node>=6));
  assert.ok(tasks.every(t=>t.eta<=PARAMS.forecastTicks));
  assert.ok(tasks.length<=PARAMS.forecastTasks);
});

test('weighted forecast stops after one 8-tick road, but includes a committed transit endpoint',()=>{
  const tasks=forecast(8);assert.ok(tasks.some(t=>t.node===1));assert.ok(!tasks.some(t=>t.node===2));
  const transit=forecast(16,true);assert.ok(transit.some(t=>t.node===1&&t.eta===15));
  assert.ok(transit.every(t=>t.eta<=15+PARAMS.forecastTicks));
});
