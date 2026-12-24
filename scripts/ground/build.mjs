import {createServer} from 'vite';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {groundVersion} from './version.mjs';

const version=groundVersion(),dir='.local/ground/'+version;
await fs.mkdir(dir,{recursive:true});
await fs.mkdir('dist/ground',{recursive:true});
// Type declaration beside the data, copied with the public files.
await fs.rm('dist/data/world.d.json.ts',{force:true});
// Use the same TypeScript, JSON imports and dependencies as the web app.
// No WebSocket listener, browser, WebGL canvas or remote data source.
const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
try{
 const {bake}=await server.ssrLoadModule('/scripts/ground/bake.ts');
 const {transpose,unpack}=await server.ssrLoadModule('/src/environment/ground-format.ts');
 const {applyMapEdits,pristineOf}=await server.ssrLoadModule('/src/editor/map-edits.ts');
 const read=n=>fs.readFile('public/data/'+n+'.json','utf8');
 const digest=s=>createHash('sha256').update(s).digest('hex');
 const worldText=await read('world'),demText=await read('elevation'),edits=JSON.parse(await read('owner-map-edits'));
 const world=JSON.parse(worldText),dem=JSON.parse(demText);
 applyMapEdits(world,pristineOf(world),edits);
 for(const year of [2025,2005,1985]){
   const file=dir+'/'+year+'.bin';
   if(!await fs.stat(file).catch(()=>false)){
     const {chunks,arrays}=bake(world,dem,year);
     const meta=Buffer.from(JSON.stringify({year,chunks,lengths:arrays.map(a=>a.byteLength),
       world:digest(worldText),dem:digest(demText),edits:JSON.stringify(edits)}));
     const head=Buffer.alloc(Math.ceil((meta.length+4)/8)*8);
     head.writeUInt32LE(meta.length);meta.copy(head,4);
     const packed=Buffer.concat([head,...arrays.map((a,i)=>transpose(new Uint8Array(a.buffer),i,true))]);
     const compressed=gzipSync(packed,{level:5});
     // Decode every freshly built pack through the browser reader before
     // publishing. A changed field order or any lost bits must fail the build.
     const result=unpack(packed,year,digest(worldText),digest(demText),JSON.stringify(edits));
     for(const [i,column] of [result.xyz,result.terrain,result.uv,result.refs,result.triangles,result.flags].entries()){
       if(!Buffer.from(column.buffer,column.byteOffset,column.byteLength).equals(Buffer.from(arrays[i].buffer)))
         throw Error('Ground round-trip mismatch for '+year+' field '+i);
     }
     await fs.writeFile(file+'.tmp',compressed);
     await fs.rename(file+'.tmp',file);
   }
   await fs.copyFile(file,'dist/ground/'+version+'-'+year+'.bin');
   console.log('Ground',year,(await fs.stat(file)).size,'bytes');
 }
}finally{await server.close()}
