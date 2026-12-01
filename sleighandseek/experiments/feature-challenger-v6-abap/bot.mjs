#!/usr/bin/env node
import {createInterface} from 'node:readline';
import {AbapBot} from './adapter.mjs';
const bot=new AbapBot();
const input=createInterface({input:process.stdin});
// for-await serializes ABAP calls: a burst of JSONL must never race shared state.
for await (const line of input){
 if(bot.finished||!line.trim())continue;
 let message;
 try{
  message=JSON.parse(line);
  const response=await bot.handle(message);
  if(response!==undefined)process.stdout.write(JSON.stringify(response)+'\n');
  if(bot.finished){input.close();process.stdin.pause();break;}
 }catch(error){
  process.stderr.write(String(error instanceof Error?error.stack:error)+'\n');
  if(message?.type==='obs'&&Number.isInteger(message.obs.tick))
   process.stdout.write(JSON.stringify(await bot.fallback(message.obs))+'\n');
 }
}
