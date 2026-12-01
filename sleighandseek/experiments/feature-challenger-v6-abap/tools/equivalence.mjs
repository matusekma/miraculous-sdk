// Test-only oracle. This module is deliberately outside the production import graph.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Strategy} from '../../feature-challenger-v6/src/strategy.ts';
import {AbapBot} from '../adapter.mjs';
import {decode} from '../runtime.mjs';

export class OriginalBot {
  finished=false;
  handle(m){
    if(this.finished)return;
    switch(m.type){
      case 'init':this.strategy=new Strategy(m.static);return {type:'ready',name:'V6 compiled timed delivery and territory pursuit'};
      case 'loadout':return {type:'loadout',loadout:this.strategy.loadout(m.view)};
      case 'slow_tiles':return {type:'slow_tiles',tiles:this.strategy.slowTiles(m.view)};
      case 'goblin_setup':return {type:'goblin_setup',...this.strategy.goblinSetup(m.view)};
      case 'elf_starts':return {type:'elf_starts',starts:this.strategy.elfStarts(m.view)};
      case 'obs':return {type:'action',tick:m.obs.tick,moves:this.strategy.moves(m.obs)};
      case 'game_over':this.finished=true;return;
    }
  }
}
const mapValues=m=>[...m].map(([idx,value])=>({idx,value}));
const mapNodes=m=>[...m].map(([idx,node])=>({idx,node}));
// Independent structural normalization of the reference; not production FFI reuse.
const publicUnit=u=>({idx:u.idx,node:u.node===null?-1:u.node,in_transit:!!u.transit,
  frm:u.transit?.frm??-1,to:u.transit?.to??-1,progress:u.transit?.progress??0,weight:u.transit?.weight??0,
  destroy_timer:u.destroy_timer??0,dwell:u.dwell??0,legal_targets:u.legal_targets??[]});
const publicObs=o=>o===undefined?undefined:{tick:o.tick,score:o.score,my:o.my.map(publicUnit),elves:o.elves.map(publicUnit),goblins:o.goblins.map(publicUnit),carrying:[]};
const refGraph=g=>({n:g.n,adj:g.adj,roads:g.roads.map(([u,v])=>({u,v})),distances:g.distances.map(r=>[...r]),landmarks:g.landmarks,centrality:[...g.centrality],traffic:[...g.traffic]});
const abapGraph=g=>({n:decode(g.n),adj:decode(g.adj).map(r=>r.values),roads:decode(g.roads),distances:decode(g.distances).map(r=>r.values),landmarks:decode(g.landmarks),centrality:decode(g.centrality),traffic:decode(g.traffic)});
export function snapshots(original,port,includeGraphs=false){
  if(!original.strategy)return [undefined,undefined];
  const a=original.strategy,b=port.strategy;
  const left={finished:original.finished,destinations:Object.entries(a.destinations).map(([gid,node])=>({gid:Number(gid),node}))};
  const right={finished:port.finished,destinations:decode(b.destinations)};
  if(includeGraphs){
    left.graphs={base:refGraph(a.base),hunter:refGraph(a.hunter),evader:refGraph(a.evader)};
    right.graphs={base:abapGraph(b.base.get()),hunter:abapGraph(b.hunter.get()),evader:abapGraph(b.evader.get())};
  }
  if(a.elf){
    const e=a.elf,p=b.elf.get();
    left.elf={memory:[...e.memory].map(([idx,m])=>({idx,nodes:m.nodes,cargo:m.cargo,last_progress:m.lastProgress,target:m.target})),
      modes:mapValues(e.modes),opponent_previous:mapNodes(e.opponentPrevious),aggression:e.aggression,expansions:e.expansions,truncated:e.truncated};
    right.elf=Object.fromEntries(['memory','modes','opponent_previous','aggression','expansions','truncated'].map(k=>[k,decode(p[k])]));
  }
  if(a.goblin){
    const g=a.goblin,p=b.goblin.get();
    left.goblin={tracks:[...g.tracks].map(([idx,t])=>({idx,nodes:t.nodes,visits:[...t.visits].map(([node,count])=>({node,count})),last_score_tick:t.lastScoreTick})),
      modes:mapValues(g.modes),previous_tasks:mapNodes(g.previousTasks),last_score:g.lastScore,empty:[...g.empty],previous:publicObs(g.previous),
      territory_nodes:g.territoryNodes.map(r=>[...r]),territory_other:[...g.territoryOther]};
    right.goblin={...Object.fromEntries(['tracks','modes','previous_tasks','last_score','empty','territory_other'].map(k=>[k,decode(p[k])])),
      previous:decode(p.has_previous)?decode(p.previous):undefined,territory_nodes:decode(p.territory_nodes).map(r=>r.values)};
  }
  return [left,right];
}
export const canonical=value=>JSON.stringify(value,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?String(v):Object.is(v,-0)?'-0':v);

export async function compareHistory(history,{portFactory=()=>new AbapBot(),retainFailure=true,id='history'}={}){
  const original=new OriginalBot(),port=portFactory();
  const outputs=createHash('sha256'),states=createHash('sha256');
  const report={id,steps:0,responses:0,observations:0,max_abap_step_ms:0,elf_modes:{},goblin_modes:{},output_sha256:null,state_sha256:null};
  const prefix=[];
  for(const record of history){
    const message=Object.hasOwn(record,'input')?record.input:record;prefix.push(message);
    const expected=original.handle(message);
    const start=performance.now(),actual=await port.handle(message);
    report.max_abap_step_ms=Math.max(report.max_abap_step_ms,performance.now()-start);
    const [expectedState,actualState]=snapshots(original,port,['init','goblin_setup','elf_starts'].includes(message.type));
    let kind;
    if(Object.hasOwn(record,'input')&&!isDeepStrictEqual(record.reply??undefined,expected))kind='recorded reply mismatch';
    else if(!isDeepStrictEqual(expected,actual))kind='response mismatch';
    else if(!isDeepStrictEqual(expectedState,actualState))kind='state mismatch';
    if(kind){
      if(retainFailure)writeFileSync(new URL('../evidence/counterexample.json',import.meta.url),JSON.stringify({id,kind,step:report.steps,prefix,expected,actual,expectedState,actualState},null,2)+'\n');
      assert.fail(`${kind}: ${id}, step=${report.steps}, type=${message.type}, tick=${message.obs?.tick}`);
    }
    outputs.update(canonical([report.steps,expected])+'\n');states.update(canonical([report.steps,expectedState])+'\n');
    report.steps++;if(expected!==undefined)report.responses++;if(message.type==='obs')report.observations++;
    if(message.type==='obs')for(const [side,controller] of [['elf',original.strategy.elf],['goblin',original.strategy.goblin]])
      if(controller)for(const mode of controller.modes.values())report[`${side}_modes`][mode]=(report[`${side}_modes`][mode]??0)+1;
  }
  report.output_sha256=outputs.digest('hex');report.state_sha256=states.digest('hex');return report;
}
