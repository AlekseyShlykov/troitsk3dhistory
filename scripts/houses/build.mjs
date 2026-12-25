import {createServer} from 'vite';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import {houseVersion} from '../ground/version.mjs';

const version=houseVersion(),dir='.local/houses/'+version,only=Number(process.argv[2]);
/** Build the houses of one year with the code of the game and write them down by parts of the city. */
async function bake(year){
 const out=dir+'/'+year;
 if(await fs.stat(out+'/plan.bin').catch(()=>false))return;
 await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out,{recursive:true});
 const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
 // Paint is mixed by the game: here only its recipe counts.
 const nothing=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:nothing,apply:()=>nothing,set:()=>true});
 globalThis.document??={addEventListener(){},removeEventListener(){},createElement:()=>({width:1,height:1,style:{},getContext:()=>nothing})};
 try{
  const load=path=>server.ssrLoadModule('/src/'+path),lib=path=>server.ssrLoadModule('@babylonjs/core/'+path);
  const {groundStamp,fileOf}=await load('environment/ground-loader.ts'),{applyMapEdits,pristineOf}=await load('editor/map-edits.ts');
  const {installElevation,installTerrainCuts}=await load('world/elevation.ts'),{terrainCutsAt}=await load('timeline/environment.ts');
  const {buildingModelsAt}=await load('buildings/presentation.ts'),{nothing:empty,share}=await load('world/contents.ts');
  const {HousePaint,HouseRow}=await load('world/houses.ts'),{NotedBatches,packHouses,openHouses,unfold}=await load('world/house-pack.ts');
  const {cityMaterials}=await load('world/city-materials.ts'),{madeBy}=await load('environment/materials.ts'),{Shapes}=await load('world/upload.ts');
  const {BuildingGeometryCache}=await load('buildings/geometry-cache.ts');
  const {NullEngine}=await lib('Engines/nullEngine'),{Scene}=await lib('scene'),{InternalTexture,InternalTextureSource}=await lib('Materials/Textures/internalTexture');
  const read=n=>fs.readFile('public/data/'+n+'.json','utf8'),digest=s=>createHash('sha256').update(s).digest('hex');
  const worldText=await read('world'),demText=await read('elevation'),edits=JSON.parse(await read('owner-map-edits'));
  const world=JSON.parse(worldText),stamp=groundStamp(digest(worldText),digest(demText),JSON.stringify(edits));
  applyMapEdits(world,pristineOf(world),edits);installElevation(JSON.parse(demText));installTerrainCuts(terrainCutsAt(world,year));
  const model=async path=>JSON.parse(await fs.readFile('public/assets/buildings/'+path+'.json','utf8'));
  const assets={panels:{3:await model('ii57/ii57-3sections-12floors'),5:await model('ii57/ii57-5sections-12floors')},lowPanel:await model('low-panel/five-floors')};
  const log=console.log;console.log=(...a)=>{if(!String(a[0]).startsWith("BJS - "))log(...a);};
  const stage=()=>{
   const engine=new NullEngine();
   engine.createDynamicTexture=(width,height)=>Object.assign(new InternalTexture(engine,InternalTextureSource.Dynamic),{width,height,baseWidth:width,baseHeight:height,isReady:true});
   engine.updateDynamicTexture=()=>{};
   return new Scene(engine);
  };
  const start=Date.now(),parts=[...share({...empty(),buildings:buildingModelsAt(world,year)})],list=[];let size=0,open=0,houses=0,meshes=0,most=['',0];
  // One bench for making paint anew: what a house changed in it shows against this.
  const bench=stage(),plain=cityMaterials(bench,year),fresh=made=>made[0]==='city'?plain[made[1]]:madeBy(bench,made);
  for(const [key,{contents}] of parts){
   const scene=stage(),city=cityMaterials(scene,year),built=[],batches=new NotedBatches(scene,built);
   const shop={scene,batches,mats:city,shapes:new Shapes(scene),meshes:built,colliders:[],tops:[],ground:()=>{throw Error('A house asks for the finished ground');}};
   const row=new HouseRow(shop,year,new HousePaint(scene),assets,new BuildingGeometryCache(0));
   for(const b of contents.buildings)for(const _ of row.adding(b));
   for(const _ of row.finishing());
   const ids=contents.buildings.map(b=>b.id),bytes=packHouses(year,key,ids,{meshes:built,batches,walls:row.walls,colliders:shop.colliders,tops:shop.tops,imported:row.imported,towers:row.towers},city,fresh);
   // What the game will read must be whole before it is published.
   const back=openHouses(bytes,year,key),steps=unfold(back);let step=steps.next();while(!step.done)step=steps.next();
   const places=step.value;
   if(back.meshes.length!==built.length||places[0].length!==built.reduce((n,m)=>n+m.getTotalVertices()*3,0)||places[5].length!==built.reduce((n,m)=>n+m.getTotalIndices(),0))throw Error('Houses were lost in '+year+' '+key);
   const file=gzipSync(bytes,{level:7});await fs.writeFile(out+'/'+fileOf(key),file);
   list.push(key);size+=file.length;open+=bytes.length;houses+=ids.length;meshes+=built.length;if(file.length>most[1])most=[key,file.length];
   scene.getEngine().dispose();
  }
  await fs.writeFile(out+'/plan.tmp',gzipSync(JSON.stringify({year,stamp,parts:list}),{level:9}));await fs.rename(out+'/plan.tmp',out+'/plan.bin');
  console.log('Houses',year,houses,'in',list.length,'parts,',meshes,'meshes,',size,'bytes,',open,'opened, largest',...most,((Date.now()-start)/1000).toFixed(1)+' s');
 }finally{await server.close();}
}
if(only)await bake(only);
else{
 // One year a process: each starts with a clean memory.
 for(const year of [2025,2005,1985])if(!await fs.stat(dir+'/'+year+'/plan.bin').catch(()=>false)){
  const {status}=spawnSync(process.execPath,[...process.execArgv,process.argv[1],String(year)],{stdio:'inherit'});
  if(status)process.exit(status);
 }
 await fs.rm('dist/houses',{recursive:true,force:true});
 await fs.cp(dir,'dist/houses/'+version,{recursive:true});
 console.log('Houses',version,'are in dist');
}
