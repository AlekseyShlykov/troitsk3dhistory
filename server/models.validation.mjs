import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createCommentsServer} from './comments.mjs';
import {modelFixture} from './fixtures/model.mjs';
import {MAX_MODEL_BYTES} from './models.mjs';

const origin='http://localhost:5173',key='test-model-owner',bytes=modelFixture();
const draft=()=>({requestId:randomUUID(),buildingId:'osm-way-44104622',year:2005,author:' Автор ',note:'<script>test</script> — крыша',sourceUrl:'https://example.org/model',license:'CC-BY-4.0',filename:'дом.glb',rightsConfirmed:true,model:bytes.toString('base64')});
async function start(options={}){const server=createCommentsServer({database:':memory:',origins:[origin],mapSuggestionsKey:key,...options});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}/api/model-suggestions`;return {server,url,post:(value,headers={})=>fetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(value)}),stop:()=>new Promise(r=>{server.close(r);server.closeAllConnections();})};}

test('model proposals persist exact bytes and attribution, isolate review and retry without duplicates',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'troitsk-models-')),database=join(dir,'models.sqlite');let api=await start({database});
 try{
  const value=draft(),r=await api.post(value);assert.equal(r.status,201);const s=(await r.json()).suggestion;assert.equal(s.author,'Автор');assert.equal(s.year,2005);assert.equal(s.status,'pending');assert.equal(s.bytes,bytes.length);assert.equal(s.geometry.primitives,1);assert.equal(s.rightsConfirmed,true);assert.equal(s.licenseUrl,'https://creativecommons.org/licenses/by/4.0/');
  assert.equal((await api.post(value)).status,200);assert.equal((await api.post({...value,note:'changed'})).status,409);assert.equal((await api.post({...value,model:modelFixture({asset:{version:'2.0',generator:'changed'}}).toString('base64')})).status,409);
  assert.equal((await fetch(api.url)).status,401);assert.equal((await fetch(api.url+'/'+s.id+'/file')).status,401);assert.equal((await fetch(api.url,{headers:{'X-Owner-Key':'wrong'}})).status,401);
  await api.stop();api=await start({database});const headers={'X-Owner-Key':key};
  const list=await (await fetch(api.url,{headers})).json();assert.equal(list.suggestions.length,1);assert.equal(list.suggestions[0].id,s.id);assert.equal(list.suggestions[0].note,value.note);
  const file=await fetch(api.url+'/'+s.id+'/file',{headers});assert.equal(file.headers.get('content-type'),'model/gltf-binary');assert.match(file.headers.get('content-disposition'),/^attachment;/);assert.deepEqual(Buffer.from(await file.arrayBuffer()),bytes);
  const exported=join(dir,'export');await promisify(execFile)(process.execPath,['scripts/tools/model-suggestions.mjs','fetch',s.id],{env:{...process.env,MODEL_SUGGESTIONS_URL:api.url,MODEL_SUGGESTIONS_KEY:key,MODEL_SUGGESTIONS_DIR:exported},timeout:10000});
  assert.deepEqual(await readFile(join(exported,s.id,'model.glb')),bytes);const meta=JSON.parse(await readFile(join(exported,s.id,'proposal.json'),'utf8'));assert.equal(meta.sha256,createHash('sha256').update(bytes).digest('hex'));assert.equal(meta.license,value.license);
 }finally{await api.stop();await rm(dir,{recursive:true,force:true});}
});

test('model proposals require a known house, period, permission, GLB and contained resources',async()=>{
 const api=await start();
 try{
  const wrongHeader=Buffer.from(bytes);wrongHeader.writeUInt32LE(1,4);
  const malformed=Buffer.from(bytes);malformed.writeUInt32LE(bytes.length+12,12);
  const patches=[{buildingId:'fake'},{year:2006},{author:' '},{author:'a'.repeat(81)},{license:'unknown'},{rightsConfirmed:false},{sourceUrl:'javascript:alert(1)'},{filename:'../file.glb'},{filename:'file.gltf'},{requestId:['a'.repeat(36)]},{model:wrongHeader.toString('base64')},{model:malformed.toString('base64')},{model:modelFixture({buffers:[{byteLength:36,uri:'https://example.org/model.bin'}]}).toString('base64')},{model:modelFixture({images:[{uri:'https://example.org/image.png'}]}).toString('base64')},{model:modelFixture({bufferViews:[{buffer:0,byteOffset:20,byteLength:36}]}).toString('base64')},{model:modelFixture({meshes:[]}).toString('base64')},{model:'AAAA'},{model:bytes.toString('base64')+'!'}];
  for(const p of patches)assert.equal((await api.post({...draft(),...p})).status,400,JSON.stringify(p).slice(0,100));
  assert.equal((await api.post(draft(),{Origin:'https://unrelated.example'})).status,403);
  assert.equal((await api.post(draft(),{'Content-Type':'text/plain'})).status,415);
  const noOrigin=await fetch(api.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft())});assert.equal(noOrigin.status,403);
  const list=await (await fetch(api.url,{headers:{'X-Owner-Key':key}})).json();assert.equal(list.suggestions.length,0);
  const preflight=await fetch(api.url,{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
 }finally{await api.stop();}
});

test('model storage limits are atomic and retries remain idempotent at the rate limit',async()=>{
 const api=await start({modelUploadLimit:1}),quota=await start({modelQuotaBytes:bytes.length-1}),size=await start({modelMaxFileBytes:bytes.length-1});
 try{
  const value=draft();assert.equal((await api.post(value)).status,201);assert.equal((await api.post(value)).status,200);assert.equal((await api.post(draft())).status,429);
  assert.equal((await quota.post(draft())).status,507);assert.equal((await size.post(draft())).status,400);
  for(const a of [quota,size])assert.equal((await (await fetch(a.url,{headers:{'X-Owner-Key':key}})).json()).suggestions.length,0);
  assert.equal((await size.post({...draft(),note:'a'.repeat(40000)})).status,413);
 }finally{await api.stop();await quota.stop();await size.stop();}
});

test('a model near the advertised 25 MiB limit uploads without base64 parser overflow',async()=>{
 const api=await start();
 try{
  const large=modelFixture({},MAX_MODEL_BYTES-1024);assert.ok(large.length<MAX_MODEL_BYTES&&large.length>MAX_MODEL_BYTES-1024);
  const r=await api.post({...draft(),model:large.toString('base64')});assert.equal(r.status,201);const s=(await r.json()).suggestion;assert.equal(s.bytes,large.length);assert.equal(s.sha256,createHash('sha256').update(large).digest('hex'));
  const file=await fetch(api.url+'/'+s.id+'/file',{headers:{'X-Owner-Key':key}});assert.deepEqual(Buffer.from(await file.arrayBuffer()),large);
 }finally{await api.stop();}
});
