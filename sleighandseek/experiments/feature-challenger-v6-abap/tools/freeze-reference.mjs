import {writeFileSync,mkdirSync} from 'node:fs';import {join} from 'node:path';import {spawnSync} from 'node:child_process';
import {referenceManifest,root,reference} from './provenance.mjs';
mkdirSync(join(root,'evidence'),{recursive:true});
const git=spawnSync('git',['status','--porcelain','--','.'],{cwd:reference,encoding:'utf8'});
if(git.status!==0||git.stdout.trim())throw new Error('Reference must be clean before freeze');
writeFileSync(join(root,'evidence/reference-manifest.json'),JSON.stringify(referenceManifest(),null,2)+'\n',{flag:'wx'});
console.log('Frozen reference runtime; existing manifest will never be overwritten automatically.');
