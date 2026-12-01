import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {root,reference,referenceManifest,portManifest,files,digest} from './provenance.mjs';
const out=join(root,'evidence');mkdirSync(out,{recursive:true});
const report={status:'RUNNING',formal_proof:false,started:new Date().toISOString(),node:process.version,platform:process.platform,arch:process.arch,commands:[]};
const save=()=>writeFileSync(join(out,'verification.json'),JSON.stringify(report,null,2)+'\n');
function run(command,args,cwd=root,log){
  console.log(`$ ${command} ${args.join(' ')}`);
  const r=spawnSync(command,args,{cwd,encoding:'utf8',timeout:600000,maxBuffer:16*1024*1024,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  if(log)writeFileSync(join(out,log),(r.stdout??'')+(r.stderr??''));
  const count=/(?:ℹ|#) tests (\d+)/.exec(r.stdout??'');
  report.commands.push({command:[command,...args],cwd:cwd===root?'port':'original',exit_status:r.status,tests:count?Number(count[1]):undefined,log});
  if(r.status!==0)throw new Error(`command failed: ${command} ${args.join(' ')}\n${r.error??''}\n${r.stdout??''}\n${r.stderr??''}`);
  console.log((r.stdout??'').trim().split('\n').slice(-10).join('\n'));
  return r;
}
try{
  save();
  const frozen=JSON.parse(readFileSync(join(out,'reference-manifest.json')));
  assert.deepEqual(referenceManifest(),frozen,'frozen reference source has changed');
  report.reference_manifest=frozen;
  run(process.execPath,['tools/mutation-check.mjs'],root,'semantic-mutation.txt');
  run('npm',['test'],reference,'original-tests.txt');
  run('npm',['test'],root,'port-tests.txt');
  run('python3',['tools/capture-games.py'],root,'full-games.txt');
  const {auditProduction}=await import('./audit.mjs');report.production_audit=auditProduction();
  const {compareHistory}=await import('./equivalence.mjs');
  const histories=JSON.parse(gunzipSync(readFileSync(join(out,'engine-histories.json.gz'))));
  const passes=[];
  for(let pass=0;pass<2;pass++){
    const results=[];
    for(const history of histories){
      const r=await compareHistory(history.records,{id:history.id});results.push(r);
      console.log(`pass ${pass+1}: ${r.id}; ${r.responses} responses and ${r.steps} state snapshots match`);
    }
    passes.push(results);
  }
  assert.deepEqual(passes[0].map(r=>[r.id,r.output_sha256,r.state_sha256]),passes[1].map(r=>[r.id,r.output_sha256,r.state_sha256]),'repeated histories changed decisions or state');
  assert.deepEqual(referenceManifest(),frozen,'reference changed during verification');
  report.replay_passes=2;report.histories=passes[0];report.repeat_identical=true;
  report.unique_protocol_responses=passes[0].reduce((n,r)=>n+r.responses,0);
  report.unique_observations=passes[0].reduce((n,r)=>n+r.observations,0);
  report.full_game_pairs=JSON.parse(readFileSync(join(out,'games.json')));
  report.independent_full_games=report.full_game_pairs.length*2;
  report.bounded_exhaustive_domains={
    graph:{nodes:3,undirected_edge_choices:[0,1,2],graphs:27,dijkstra_sources_per_graph:3,astar_goals_per_source:3,astar_limits:[0,1,2,3]},
    assignment:{domains:[[0,0,1],[1,1,3],[1,2,3],[1,3,3],[2,2,3],[2,3,3],[3,3,2]],description:'[rows, columns, cost alphabet size]; costs start at -1',matrices:1362},
    crossing:{weight:4,states_per_unit:7,before_after_combinations:2401},
    masks:{hunter_indices:65,explicit_masks:10}
  };
  report.limitations=[
    'Evidence is exact only on the enumerated domains and captured histories, not a universal formal proof.',
    'Targets the pinned standalone ABAP transpiler; native SAP execution is not certified.',
    '400-node probes deliberately relax transport deadlines; measured actions exceed 100 ms and setup can exceed 5 s. This port is not competition-timing compatible at league sizes.',
    'Frozen compiled production configuration only; alternate injected StrategyConfig policies and malformed game histories are outside the equivalence claim.'
  ];
  report.port_manifest=portManifest();
  const kit=new URL('../../../sleigh-and-seek-player-kit/',import.meta.url).pathname;
  report.engine_manifest=Object.fromEntries(['game','protocol','harness'].flatMap(d=>files(join(kit,d))).filter(p=>p.endsWith('.py')).map(p=>[p.slice(kit.length),digest(readFileSync(p))]));
  report.artifacts=Object.fromEntries(['reference-manifest.json','engine-histories.json.gz','games.json','semantic-mutation.txt','original-tests.txt','port-tests.txt','full-games.txt'].map(p=>[p,digest(readFileSync(join(out,p)))]));
  report.status='PASS';report.completed=new Date().toISOString();save();
  console.log(`PASS: ${report.unique_protocol_responses} exact protocol responses + state, replayed twice; ${report.independent_full_games} independent full games.`);
}catch(error){
  report.status='FAIL';report.error=String(error.stack??error);save();console.error(report.error);process.exitCode=1;
}
