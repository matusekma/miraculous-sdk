import test from 'node:test';import assert from 'node:assert/strict';
import {elfMode} from '../../feature-challenger-v6/src/elf.ts';
import {goblinMode,headingWeight} from '../../feature-challenger-v6/src/goblin.ts';
import {featureConfig} from '../../feature-challenger-v6/src/generated/feature-config.ts';
import {classes,call,decode} from '../runtime.mjs';
test('all Elf mode boundaries match, including learned aggression and heavy/slow cargo',async()=>{
 for(const cargo of [0,1,7,8])for(const danger of [3,9,12,20])for(const remaining of [99,100,101,180])for(const stalled of [13,14]){
  const signals={cargo,danger,remaining,nearest:4,stalled,detour:1.8,slow:8,aggression:0.5};
  assert.equal(decode(await call(classes.ZCL_ELF,'elf_mode',signals)),elfMode(signals,featureConfig.elf.movement));
 }
});
test('Goblin mode ordering and team-scaled heading boundaries match',async()=>{
 for(const remaining of [99,100,101,180])for(const tick of [25,26,70])for(const repetitions of [2,3])for(const commitment of [1,2])for(const shortcut of [2,3])
  assert.equal(decode(await call(classes.ZCL_GOBLIN,'goblin_mode',{remaining,tick,repetitions,commitment,shortcut})),goblinMode(remaining,tick,repetitions,commitment,shortcut,featureConfig.goblin.movement));
 for(let visible=0;visible<=8;visible++)assert.equal(decode(await call(classes.ZCL_GOBLIN,'heading_weight',{visible})),headingWeight(2.5,8,visible,3));
});
