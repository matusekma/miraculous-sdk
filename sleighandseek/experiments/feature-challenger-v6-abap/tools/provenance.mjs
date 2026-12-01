import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {relative,join} from 'node:path';
export const root=new URL('../',import.meta.url).pathname;
export const reference=new URL('../../feature-challenger-v6/',import.meta.url).pathname;
export const digest=value=>createHash('sha256').update(value).digest('hex');
export function files(folder){return readdirSync(folder,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(folder,e.name)):[join(folder,e.name)]).sort();}
export function referenceManifest(){return Object.fromEntries([join(reference,'bot.ts'),...files(join(reference,'src'))].sort().map(p=>[relative(reference,p),digest(readFileSync(p))]));}
export function portManifest(){return Object.fromEntries(['bot.mjs','adapter.mjs','runtime.mjs','package.json','package-lock.json','abap_transpile.json',...files(join(root,'src')).map(p=>relative(root,p)),...files(join(root,'test')).map(p=>relative(root,p)),...files(join(root,'tools')).map(p=>relative(root,p))].sort().map(p=>[p,digest(readFileSync(join(root,p)))]));}
