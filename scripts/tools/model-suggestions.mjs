#!/usr/bin/env node
/** Read/download proposals for owner review. Never modifies the map or raw sources. */
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const base=(process.env.MODEL_SUGGESTIONS_URL??'https://comments-api-production-15ba8807.up.railway.app/api/model-suggestions').replace(/\/$/,'');
const key=process.env.MODEL_SUGGESTIONS_KEY??process.env.MAP_SUGGESTIONS_KEY??await readFile(resolve(root,'.local/map-suggestions-key.txt'),'utf8').then(s=>s.trim()).catch(()=>'');
const dir=resolve(process.env.MODEL_SUGGESTIONS_DIR??resolve(root,'.local/model-suggestions'));
const [command,id]=process.argv.slice(2);
if(!['list','fetch'].includes(command)){console.log('Usage: node scripts/tools/model-suggestions.mjs list | fetch [id]');process.exit(0);}
if(!key)throw new Error('Set MODEL_SUGGESTIONS_KEY / MAP_SUGGESTIONS_KEY or .local/map-suggestions-key.txt.');
if(id&&!/^[a-f0-9-]{36}$/i.test(id))throw new Error('Invalid proposal ID.');
const get=async path=>{const r=await fetch(base+path,{headers:{'X-Owner-Key':key},signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(`Model API: ${r.status}`);return r;};
let after=0;
do{
 const page=id?{suggestions:[(await (await get('/'+id)).json()).suggestion],nextAfter:null}:await (await get('?after='+after)).json();
 for(const s of page.suggestions){
  if(!/^[a-f0-9-]{36}$/i.test(s.id))throw new Error('Invalid ID returned by API.');
  if(command==='fetch'){
   const bytes=Buffer.from(await (await get('/'+s.id+'/file')).arrayBuffer());
   if(createHash('sha256').update(bytes).digest('hex')!==s.sha256)throw new Error('Model checksum mismatch: '+s.id);
   const target=resolve(dir,s.id);await mkdir(target,{recursive:true});await writeFile(resolve(target,'model.glb'),bytes);await writeFile(resolve(target,'proposal.json'),JSON.stringify(s,null,2)+'\n');
  }
  console.log(JSON.stringify({id:s.id,building:s.buildingAddress,year:s.year,author:s.author,license:s.license,bytes:s.bytes,status:s.status}));
 }
 after=page.nextAfter;
}while(after!==null);
if(command==='fetch')console.log('Saved models and metadata to '+dir);
