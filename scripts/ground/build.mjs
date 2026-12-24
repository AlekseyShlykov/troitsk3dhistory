import {createServer} from 'vite';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import {groundVersion} from './version.mjs';

const version=groundVersion(),dir='.local/ground/'+version,only=Number(process.argv[2]);
/** Resolve one year and write it by sectors: ground in one file each, and a plan with all trees, lamps and cars. */
async function bake(year){
 const out=dir+'/'+year;
 if(await fs.stat(out+'/plan.bin').catch(()=>false))return;
 await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out,{recursive:true});
 // Use the same TypeScript, JSON imports and dependencies as the web app.
 // No WebSocket listener, browser, WebGL canvas or remote data source.
 const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
 // The layout asks the drawing code what is solid; nothing is painted here.
 const nothing=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:nothing,apply:()=>nothing,set:()=>true});
 globalThis.document??={addEventListener(){},removeEventListener(){},createElement:()=>({width:1,height:1,style:{},getContext:()=>nothing})};
 try{
  const load=path=>server.ssrLoadModule('/src/'+path);
  const {bakeGround}=await load('environment/ground-bake.ts'),{pack,columnsOf,openGround}=await load('environment/ground-format.ts'),{groundStamp}=await load('environment/ground-loader.ts');
  const {applyMapEdits,pristineOf}=await load('editor/map-edits.ts'),{installElevation,installTerrainCuts}=await load('world/elevation.ts');
  const {roadsAt,terrainCutsAt}=await load('timeline/environment.ts'),{lawnHeight}=await load('environment/lawn.ts'),{pavingHeights}=await load('environment/packed-ground.ts');
  const {cityLayout,packLayout}=await load('world/layout.ts'),{WalkGround}=await load('world/walk-ground.ts');
  const {NullEngine}=await server.ssrLoadModule('@babylonjs/core/Engines/nullEngine'),{Scene}=await server.ssrLoadModule('@babylonjs/core/scene');
  const {InternalTexture,InternalTextureSource}=await server.ssrLoadModule('@babylonjs/core/Materials/Textures/internalTexture');
  const read=n=>fs.readFile('public/data/'+n+'.json','utf8'),digest=s=>createHash('sha256').update(s).digest('hex');
  const worldText=await read('world'),demText=await read('elevation'),edits=JSON.parse(await read('owner-map-edits'));
  const world=JSON.parse(worldText),stamp=groundStamp(digest(worldText),digest(demText),JSON.stringify(edits));
  applyMapEdits(world,pristineOf(world),edits);
  installElevation(JSON.parse(demText));installTerrainCuts(terrainCutsAt(world,year));
  let start=Date.now();const lap=what=>{console.log('Ground',year,what,((Date.now()-start)/1000).toFixed(1)+' s');start=Date.now();};
  const {sectors}=bakeGround(world,year),walk=new WalkGround(),index=[];let size=0;
  walk.soil=lawnHeight(roadsAt(world,year));lap('resolved');
  for(const [key,{chunks,columns}] of [...sectors].sort((a,b)=>a[0]<b[0]?-1:1)){
   const bytes=pack(year,key,chunks,columns),back=columnsOf(bytes,year,key);
   // Decode every freshly built pack through the browser reader before
   // publishing. A changed field order or any lost bits must fail the build.
   back.columns.forEach((column,i)=>{
    const was=columns[i];
    if(!Buffer.from(column.buffer,column.byteOffset,column.byteLength).equals(Buffer.from(was.buffer,was.byteOffset,was.byteLength)))throw Error('Ground round-trip mismatch for '+year+' '+key+' field '+i);
   });
   const file=gzipSync(bytes,{level:7});size+=file.length;index.push(key);
   await fs.writeFile(out+'/'+key.replace(':','_')+'.bin',file);
   const ground=openGround(year,key,chunks,columns),box=[Infinity,Infinity,-Infinity,-Infinity];
   for(let i=0;i<ground.xyz.length;i+=3){box[0]=Math.min(box[0],ground.xyz[i]);box[1]=Math.min(box[1],ground.xyz[i+2]);box[2]=Math.max(box[2],ground.xyz[i]);box[3]=Math.max(box[3],ground.xyz[i+2]);}
   walk.pave(key,box,pavingHeights(ground));
  }
  lap('written');
  const engine=new NullEngine();
  // Painted textures are neither made nor needed without a screen.
  engine.createDynamicTexture=(width,height)=>Object.assign(new InternalTexture(engine,InternalTextureSource.Dynamic),{width,height,baseWidth:width,baseHeight:height,isReady:true});
  engine.updateDynamicTexture=()=>{};
  const steps=cityLayout(new Scene(engine),world,year,walk);
  let step;do step=steps.next();while(!step.done);
  const plan=gzipSync(JSON.stringify({year,stamp,sectors:index,layout:packLayout(step.value)}),{level:9});
  engine.dispose();
  await fs.writeFile(out+'/plan.tmp',plan);await fs.rename(out+'/plan.tmp',out+'/plan.bin');lap('laid out');
  console.log('Ground',year,index.length,'sectors',size,'bytes, plan',plan.length,'bytes,',step.value.trees.at.length,'trees',step.value.lamps.length,'lamps',step.value.cars.length,'cars');
 }finally{await server.close();}
}
if(only)await bake(only);
else{
 // One year a process: each starts with a clean memory.
 for(const year of [2025,2005,1985])if(!await fs.stat(dir+'/'+year+'/plan.bin').catch(()=>false)){
  const {status}=spawnSync(process.execPath,[...process.execArgv,process.argv[1],String(year)],{stdio:'inherit'});
  if(status)process.exit(status);
 }
 // Type declaration beside the data, copied with the public files.
 await fs.rm('dist/data/world.d.json.ts',{force:true});
 await fs.rm('dist/ground',{recursive:true,force:true});
 await fs.cp(dir,'dist/ground/'+version,{recursive:true});
 console.log('Ground',version,'is in dist');
}
