// Exercise a real ABAP semantic mutation, then always restore source and rebuild.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,digest} from './provenance.mjs';
const path=join(root,'src/zcl_envelope.clas.abap');
const original=readFileSync(path,'utf8');
const condition='IF value < first.';
assert.equal(original.split(condition).length,2,'mutation condition must be unique');
const build=()=>spawnSync('npm',['run','build'],{cwd:root,encoding:'utf8',timeout:120000});
let buildResult,testResult;
try{
  writeFileSync(path,original.replace(condition,'IF value > first.'));
  buildResult=build();assert.equal(buildResult.status,0,buildResult.stdout+buildResult.stderr);
  testResult=spawnSync(process.execPath,['--test','test/assignment.test.mjs'],{cwd:root,encoding:'utf8',timeout:120000});
  assert.notEqual(testResult.status,0,'semantic mutant survived');
  assert.match(testResult.stdout,/✖ two-minimum envelope/,'expected envelope regression was not detected');
  console.log('KILLED: inverted ABAP ArrivalEnvelope minimum comparison.');
  console.log(testResult.stdout);
}finally{
  writeFileSync(path,original);
  assert.equal(digest(readFileSync(path)),digest(original),'ABAP source was not restored byte-for-byte');
  const restored=build();assert.equal(restored.status,0,restored.stdout+restored.stderr);
  console.log('RESTORED: original source bytes and clean generated build.');
}
