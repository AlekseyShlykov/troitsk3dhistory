import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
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
