#!/usr/bin/env node
/** Weekly review of map suggestions sent from the public site.
 *   node scripts/tools/map-suggestions.mjs fetch          download new suggestions to .local/map-suggestions/
 *   node scripts/tools/map-suggestions.mjs list           list downloaded suggestions
 *   node scripts/tools/map-suggestions.mjs accept <id>    append its edits to data/overrides/owner-map-edits.json (+ public copy)
 * Key: MAP_SUGGESTIONS_KEY or .local/map-suggestions-key.txt. Server: MAP_SUGGESTIONS_URL or the Railway API. */
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const dir=resolve(root,'.local/map-suggestions');mkdirSync(dir,{recursive:true});
const base=process.env.MAP_SUGGESTIONS_URL??'https://comments-api-production-15ba8807.up.railway.app/api/map-suggestions';
const keyFile=resolve(root,'.local/map-suggestions-key.txt');
const key=process.env.MAP_SUGGESTIONS_KEY??(existsSync(keyFile)?readFileSync(keyFile,'utf8').trim():'');
const [cmd,arg]=process.argv.slice(2);
const get=async path=>{const r=await fetch(base+path,{headers:{'X-Owner-Key':key}});if(!r.ok)throw new Error(`${r.status} ${await r.text()}`);return r.json();};

if(cmd==='fetch'){
  if(!key)throw new Error('No owner key: set MAP_SUGGESTIONS_KEY or create .local/map-suggestions-key.txt');
  const stateFile=resolve(dir,'.last'),after=existsSync(stateFile)?Number(readFileSync(stateFile,'utf8')):0;
  const {suggestions}=await get('?after='+after);let last=after;
  for(const s of suggestions){const full=await get('/'+s.id);writeFileSync(resolve(dir,`${s.createdAt.slice(0,10)}-${s.id}.json`),JSON.stringify(full,null,1)+'\n');last=Math.max(last,s.sequence);console.log(s.createdAt,s.author,`${s.edits} edits`,s.note||'');}
  writeFileSync(stateFile,String(last));console.log(`${suggestions.length} new suggestion(s) in .local/map-suggestions/`);
}else if(cmd==='list'){
  for(const f of readdirSync(dir).filter(f=>f.endsWith('.json')).sort()){const s=JSON.parse(readFileSync(resolve(dir,f),'utf8'));console.log(s.id,s.createdAt,s.author,`${s.edits} edits`,s.note||'',s.accepted?'(accepted)':'');}
}else if(cmd==='accept'&&arg){
  const f=readdirSync(dir).find(f=>f.includes(arg));if(!f)throw new Error('Not downloaded: '+arg);
  const s=JSON.parse(readFileSync(resolve(dir,f),'utf8'));
  const target=resolve(root,'data/overrides/owner-map-edits.json'),edits=JSON.parse(readFileSync(target,'utf8'));
  const have=new Set(edits.edits.map(e=>e.id));const add=s.data.edits.filter(e=>!have.has(e.id)).map(e=>({...e,suggestion:s.id}));
  edits.edits.push(...add);const text=JSON.stringify(edits,null,1)+'\n';
  writeFileSync(target,text);writeFileSync(resolve(root,'public/data/owner-map-edits.json'),text);
  s.accepted=new Date().toISOString();writeFileSync(resolve(dir,f),JSON.stringify(s,null,1)+'\n');
  console.log(`Accepted ${add.length} edit(s) from ${s.author}; commit data/overrides/owner-map-edits.json and public/data/owner-map-edits.json`);
}else console.log('usage: fetch | list | accept <id>');
