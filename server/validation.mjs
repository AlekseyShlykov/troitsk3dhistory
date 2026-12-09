import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createCommentsServer} from './comments.mjs';

test('shared comments persist, isolate locations, validate requests and retry without duplicates',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'solnechnaya-comments-')),database=join(directory,'test.sqlite'),origin='http://localhost:5173';
  let server,url;
  const start=async()=>{server=createCommentsServer({database,origins:[origin],postLimit:70});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}/api/comments`;};
  const stop=()=>new Promise(r=>server.close(r));
  const post=(value,site=origin)=>fetch(url,{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(value)});
  const get=async(place='building:osm-way-44104622',before)=>{const r=await fetch(url+'?place='+place+(before?'&before='+before:''));assert.equal(r.status,200);return r.json();};
  try {
    await start();const draft={placeId:'building:osm-way-44104622',author:' Алексей ',body:'<script>alert(1)</script> — воспоминание',year:2005,requestId:randomUUID()};
    const first=await post(draft);assert.equal(first.status,201);const saved=(await first.json()).comment;assert.equal(saved.author,'Алексей');
    assert.equal((await post(draft)).status,200);assert.equal((await get()).total,1);assert.equal((await get()).comments[0].body,draft.body);
    assert.equal((await post({...draft,body:'different'})).status,409);
    assert.equal((await post({...draft,requestId:randomUUID()},'https://unrelated.example')).status,403);
    for(const patch of [{author:'  '},{body:'x'.repeat(2001)},{year:2006},{placeId:'building:fake'},{placeId:'point:0.00000:0.00000'},{requestId:'invalid'}])assert.equal((await post({...draft,...patch})).status,400);
    assert.equal((await get('building:osm-way-44104623')).total,0);
    await stop();await start();assert.equal((await get()).comments[0].id,saved.id);
    for(let i=0;i<51;i++)assert.equal((await post({...draft,body:'message '+i,requestId:randomUUID()})).status,201);
    const latest=await get(),older=await get(undefined,latest.nextBefore);assert.equal(latest.comments.length,50);assert.equal(older.comments.length,2);assert.equal(new Set([...latest.comments,...older.comments].map(c=>c.id)).size,52);
    const tooBig=await post({...draft,body:'x'.repeat(17000)});assert.equal(tooBig.status,413);
  } finally {if(server?.listening)await stop();await rm(directory,{recursive:true,force:true});}
});
test('publication rate limit is enforced before writes',async()=>{
  const server=createCommentsServer({database:':memory:',origins:['http://localhost:5173'],postLimit:1});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try {const url=`http://127.0.0.1:${server.address().port}/api/comments`,post=()=>fetch(url,{method:'POST',headers:{Origin:'http://localhost:5173','Content-Type':'application/json'},body:JSON.stringify({placeId:'building:osm-way-44104622',author:'Имя',body:'Текст',year:2025,requestId:randomUUID()})});assert.equal((await post()).status,201);assert.equal((await post()).status,429);assert.equal((await (await fetch(url+'?place=building:osm-way-44104622')).json()).total,1);}finally{await new Promise(r=>server.close(r));}
});

const photoFixtureImage='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aE/wAAAAASUVORK5CYII=',matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 const photoFixtureCapture={capturedAt:'2026-11-28T10:00:00Z',gameYear:2025,position:[321,5,-20],heading:1,riding:false,flying:true,research:false,datasetHash:'a'.repeat(64),camera:{position:[321,8,-26],target:[321,6,-20],viewMatrix:matrix,projectionMatrix:matrix,yaw:1,pitch:-.1,desiredDistance:6,actualDistance:6,fov:.8,minZ:.1,maxZ:500},viewport:{width:1000,height:600,cssWidth:1440,cssHeight:900,hardwareScale:1.3,pixelRatio:1}};
test('photo references persist paired image bytes, capture metadata, periods and idempotent retries',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'solnechnaya-photos-')),database=join(dir,'test.sqlite'),origin='http://localhost:5173';let server,url;
 const start=async()=>{server=createCommentsServer({database,origins:[origin]});await new Promise(r=>server.listen(0,'127.0.0.1',r));url=`http://127.0.0.1:${server.address().port}/api/photos`;};const stop=()=>new Promise(r=>server.close(r));
 const draft={requestId:randomUUID(),photoYear:1985,note:'<img src=x> — старая площадь',photo:photoFixtureImage,gameView:photoFixtureImage,capture:photoFixtureCapture},post=(v,site=origin)=>fetch(url,{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(v)});
 try{
  await start();let res=await post(draft);assert.equal(res.status,201);const saved=(await res.json()).reference;assert.equal(saved.photoYear,1985);assert.equal(saved.capture.gameYear,2025);assert.deepEqual(saved.capture.camera.position,photoFixtureCapture.camera.position);assert.deepEqual(saved.capture.camera.viewMatrix,matrix);assert.equal(saved.note,draft.note);
  assert.equal((await post(draft)).status,200);assert.equal((await post({...draft,photoYear:2005})).status,409);
  assert.equal((await post({...draft,requestId:randomUUID()},'https://unrelated.example')).status,403);
  const oversized=Buffer.from(photoFixtureImage.split(',')[1],'base64');oversized.writeUInt32BE(100000,16);oversized.writeUInt32BE(100000,20);
  for(const patch of [{photo:'data:image/png;base64,'+oversized.toString('base64')},{photoYear:2006},{requestId:'bad'},{photo:'data:image/svg+xml;base64,PHN2Zz4='},{photo:'data:image/png;base64,AAAA'},{capture:{...photoFixtureCapture,position:[1e8,0,1e8]}},{capture:{...photoFixtureCapture,camera:{...photoFixtureCapture.camera,viewMatrix:[1]}}}])assert.equal((await post({...draft,...patch,requestId:patch.requestId??randomUUID()})).status,400);
  assert.equal((await fetch(url+'/../../server/comments.mjs')).status,404);
  await stop();await start();const list=await (await fetch(url+'?year=1985')).json();assert.equal(list.references.length,1);assert.equal(list.references[0].id,saved.id);assert.equal((await (await fetch(url+'?year=2005')).json()).references.length,0);
  const photo=await fetch(url+'/'+saved.id+'/photo'),view=await fetch(url+'/'+saved.id+'/view');assert.equal(photo.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await photo.arrayBuffer()),Buffer.from(photoFixtureImage.split(',')[1],'base64'));assert.deepEqual(Buffer.from(await view.arrayBuffer()),Buffer.from(photoFixtureImage.split(',')[1],'base64'));
  const storedCapture=(await (await fetch(url+'/'+saved.id)).json()).reference.capture;assert.equal(storedCapture.datasetHash,'a'.repeat(64));assert.equal(storedCapture.flying,true);assert.equal((await fetch(url+'?before=0')).status,400);
  const exported=join(dir,'export'),result=spawnSync(process.execPath,['server/export-photos.mjs',exported],{env:{...process.env,COMMENTS_DB_PATH:database},encoding:'utf8'});assert.equal(result.status,0,result.stderr);const index=JSON.parse(await readFile(join(exported,'index.json'),'utf8'));assert.equal(index.references.length,1);assert.equal(index.references[0].id,saved.id);assert.deepEqual(await readFile(join(exported,saved.id,'photo.png')),Buffer.from(photoFixtureImage.split(',')[1],'base64'));assert.equal(JSON.parse(await readFile(join(exported,saved.id,'reference.json'),'utf8')).capture.gameYear,2025);assert.equal((await (await fetch(url)).json()).references.length,1);
 }finally{if(server?.listening)await stop();await rm(dir,{recursive:true,force:true});}
});
test('photo storage quota rejects the pair atomically',async()=>{
 const server=createCommentsServer({database:':memory:',origins:['http://localhost:5173'],photoQuotaBytes:1});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const url=`http://127.0.0.1:${server.address().port}/api/photos`;const r=await fetch(url,{method:'POST',headers:{Origin:'http://localhost:5173','Content-Type':'application/json'},body:JSON.stringify({requestId:randomUUID(),photoYear:2005,note:'',photo:photoFixtureImage,gameView:photoFixtureImage,capture:photoFixtureCapture})});assert.equal(r.status,507);assert.equal((await (await fetch(url)).json()).references.length,0);}finally{await new Promise(r=>server.close(r));}
});

test('map suggestions: anyone submits (idempotent, rate limited), only the owner key reads',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'solnechnaya-map-suggestions-')),origin='http://localhost:5173';
  const server=createCommentsServer({database:join(dir,'t.sqlite'),origins:[origin],mapSuggestionsKey:'secret-key'});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url=`http://127.0.0.1:${server.address().port}/api/map-suggestions`;
  const post=body=>fetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const edits={version:1,edits:[{id:'a1',op:'add',kind:'trail',years:[1985],points:[[1.234567,2],[3,4]],created:'x'},{id:'e1',op:'erase',target:'all',years:[2005],circles:[[10.04,20.06,3.33]],created:'y'}]};
  try{
    const first={requestId:randomUUID(),author:' Аня ',note:'тропинка к роднику',edits};
    const saved=await post(first);assert.equal(saved.status,201);const s=(await saved.json()).suggestion;assert.equal(s.author,'Аня');assert.equal(s.edits,2);
    assert.equal((await post(first)).status,200);
    assert.equal((await post({requestId:randomUUID(),edits:{version:1,edits:[{id:'z',op:'add',kind:'lava',years:[1985],points:[[0,0],[1,1]]}]}})).status,400);
    assert.equal((await fetch(url)).status,401);assert.equal((await fetch(url,{headers:{'X-Owner-Key':'wrong'}})).status,401);
    const list=await (await fetch(url,{headers:{'X-Owner-Key':'secret-key'}})).json();assert.equal(list.suggestions.length,1);
    const full=await (await fetch(url+'/'+s.id,{headers:{'X-Owner-Key':'secret-key'}})).json();assert.deepEqual(full.data.edits[0].points[0],[1.23,2]);assert.deepEqual(full.data.edits[1].circles[0],[10,20.1,3.3]);
    for(let k=0;k<9;k++)await post({requestId:randomUUID(),edits});
    assert.equal((await post({requestId:randomUUID(),edits})).status,429);
  }finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}
});
