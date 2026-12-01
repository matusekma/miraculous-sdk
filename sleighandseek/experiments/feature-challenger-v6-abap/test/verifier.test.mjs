import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import {AbapBot} from '../adapter.mjs';
import {compareHistory} from '../tools/equivalence.mjs';
const stat={side:'goblin',graph:{0:{1:1},1:{0:1,2:1},2:{1:1}},n_nodes:3,my_units:[0],t_max:200,goblin_max_dwell:3,destroy_ticks:3,n_roadblocks:0};
const history=[{type:'init',static:stat},{type:'goblin_setup',view:{n_elves:1,n_goblins:1,n_roadblocks:0,default_starts:[0]}},{type:'obs',obs:{tick:0,score:0,elves:[{idx:0,node:2,transit:null}],goblins:[{idx:0,node:0,transit:null,destroy_timer:0,dwell:0}],my:[{idx:0,node:0,transit:null,legal_targets:[1]}],gifts:[],roadblocks:[]}},{type:'game_over',result:{}}];
test('retained real-game regression detects empty-key duplicate-comparison mistakes',async()=>{
 const records=JSON.parse(gunzipSync(readFileSync(new URL('fixtures/empty-key-history.json.gz',import.meta.url))));
 const r=await compareHistory(records,{id:'empty-key-regression',retainFailure:false});assert.equal(r.responses,34);
});
test('verifier positively compares every response and state transition',async()=>{
 const r=await compareHistory(history,{retainFailure:false});assert.equal(r.responses,3);assert.equal(r.observations,1);assert.equal(r.steps,4);
});
test('verifier rejects an intentionally wrong move',async()=>{
 const portFactory=()=>{const bot=new AbapBot(),real=bot.handle.bind(bot);bot.handle=async m=>{const r=await real(m);if(m.type==='obs')r.moves[0]=999;return r;};return bot;};
 await assert.rejects(compareHistory(history,{portFactory,retainFailure:false}),/response mismatch/);
});
test('verifier rejects state-only corruption even when all replies match',async()=>{
 const portFactory=()=>{const bot=new AbapBot(),real=bot.handle.bind(bot);bot.handle=async m=>{const r=await real(m);if(m.type==='obs')bot.strategy.goblin.get().last_score.set(999);return r;};return bot;};
 await assert.rejects(compareHistory(history,{portFactory,retainFailure:false}),/state mismatch/);
});
test('retained expected replies are checked, not silently replaced by a fresh oracle',async()=>{
 const records=history.map(input=>({input,reply:input.type==='game_over'?null:{type:'wrong'}}));
 await assert.rejects(compareHistory(records,{retainFailure:false}),/recorded reply mismatch/);
});
