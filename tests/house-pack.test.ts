import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {InternalTexture,InternalTextureSource} from '@babylonjs/core/Materials/Textures/internalTexture';
import {buildingModelsAt} from '../src/buildings/presentation';
import {BuildingGeometryCache} from '../src/buildings/geometry-cache';
import {installElevation} from '../src/world/elevation';
import {cityMaterials} from '../src/world/city-materials';
import {HousePaint,HouseRow,type HouseAssets} from '../src/world/houses';
import {Batches} from '../src/environment/batch';
import {madeBy,recipeOf,facadeMaterial,noiseMaterial,sharedWall,type Recipe} from '../src/environment/materials';
import {NotedBatches,decode,dress,encode,openHouses,packHouses,packedBlocks,unfold} from '../src/world/house-pack';
import {Shapes,uploadBlock} from '../src/world/upload';
import type {Workshop} from '../src/world/contents';
import type {WorldData,Year} from '../src/world/types';

const read=(path:string)=>JSON.parse(readFileSync(path,'utf8')),data:WorldData=read('public/data/world.json');
const assets:HouseAssets={panels:{3:read('public/assets/buildings/ii57/ii57-3sections-12floors.json'),5:read('public/assets/buildings/ii57/ii57-5sections-12floors.json')},lowPanel:read('public/assets/buildings/low-panel/five-floors.json')};
const finish=<T>(steps:Generator<void,T>)=>{let s=steps.next();while(!s.done)s=steps.next();return s.value;};
const ignore:object=new Proxy(function(){},{get:(_,key)=>key===Symbol.toPrimitive?()=>0:ignore,apply:()=>ignore,set:()=>true});
beforeAll(()=>{
  vi.stubGlobal('document',{createElement:()=>({width:1,height:1,getContext:()=>ignore}),addEventListener(){},removeEventListener(){}});
  installElevation(read('public/data/elevation.json'));
});
afterAll(()=>{vi.unstubAllGlobals();});
const stage=()=>{
  const engine=new NullEngine();
  engine.createDynamicTexture=(width,height)=>Object.assign(new InternalTexture(engine,InternalTextureSource.Dynamic),{width,height,baseWidth:width,baseHeight:height,isReady:true});
  engine.updateDynamicTexture=()=>{};
  return {engine,scene:new Scene(engine)};
};
const workshop=(scene:Scene,year:Year,batches:(meshes:Mesh[])=>Batches)=>{
  const meshes:Mesh[]=[],mats=cityMaterials(scene,year);
  return {scene,meshes,mats,batches:batches(meshes),shapes:new Shapes(scene),colliders:[],tops:[],ground:()=>0} as unknown as Workshop&{batches:NotedBatches};
};
const total=(meshes:Mesh[])=>meshes.reduce((s,m)=>({points:s.points+m.getTotalVertices(),corners:s.corners+m.getTotalIndices()}),{points:0,corners:0});

describe('houses finished by the build',()=>{
  it('folds columns of numbers without loss, whatever their size',()=>{
    for(const [stride,values] of [[1,[]],[1,[7]],[3,[0,0,0,1,-1,2,120,-130,300]],[2,[1e6,-1e6,-2e9,2e9,5,-5]],[3,new Array(9).fill(0)]] as const){
      const column=Int32Array.from(values),{planes,bytes}=encode(column,stride);
      expect(bytes.length).toBe(planes*column.length);expect([...decode(bytes,column.length,stride,planes)]).toEqual([...values]);
    }
    expect(encode(new Int32Array(6),3).planes).toBe(0);
    expect(()=>encode(new Int32Array(4),3)).toThrow('not whole');
  });
  it('mixes the same paint again from its recipe, with what the house has changed in it',()=>{
    const {engine,scene}=stage(),grey=noiseMaterial(scene,'a','#808080',2,5),wall=sharedWall(scene,'stucco','#ccbbaa'),facade=facadeMaterial(scene,2005,'panel',1);
    expect(recipeOf(grey)).toEqual(['noise','a','#808080',2,5]);
    // The outermost maker signs: a wall is not taken for the noise beneath it.
    expect(recipeOf(wall)![0]).toBe('wall');expect(recipeOf(facade)).toEqual(['facade',2005,'panel',1]);
    const again=dress(madeBy(scene,JSON.parse(JSON.stringify(recipeOf(facade)))),{alpha:.5,cull:false,glow:[.1,.2,.3]});
    expect([again.name,again.alpha,again.backFaceCulling,again.emissiveColor.g]).toEqual([facade.name,.5,false,.2]);
    expect(()=>madeBy(scene,['unheard-of'])).toThrow('Unknown paint');
    scene.dispose();engine.dispose();
  });
  for(const year of [1985,2005,2025] as const)it('sets the same street down as the browser would build, '+year,()=>{
    // A house of every way of building that the year has.
    const ways=new Map<string,ReturnType<typeof buildingModelsAt>[number]>();
    for(const b of buildingModelsAt(data,year)){
      const way=['cottage','siteModel','eraModel','modelAsset','lowPanelAsset','towerDetail','lowRise','civic'].filter(k=>k in b&&b[k as keyof typeof b]).join('+')||b.facade.value||'plain';
      if(!ways.has(way))ways.set(way,b);
    }
    const street=[...ways.values()];expect(street.length).toBeGreaterThan(5);
    const {engine,scene}=stage(),bench=stage(),plain=cityMaterials(bench.scene,year);
    const shop=workshop(scene,year,meshes=>new NotedBatches(scene,meshes)),row=new HouseRow(shop,year,new HousePaint(scene),assets,new BuildingGeometryCache(0));
    for(const b of street)finish(row.adding(b));finish(row.finishing() as Generator<void,void>);
    const bytes=packHouses(year,'0:0',street.map(b=>b.id),{meshes:shop.meshes,batches:shop.batches,walls:row.walls,colliders:shop.colliders,tops:shop.tops,imported:row.imported,towers:row.towers},shop.mats,
      (made:Recipe)=>made[0]==='city'?plain[made[1] as string]:madeBy(bench.scene,made));
    expect(()=>openHouses(bytes,year,'0:1')).toThrow('another place');expect(()=>openHouses(bytes.slice(0,-1),year,'0:0')).toThrow('incomplete');
    const pack=openHouses(bytes,year,'0:0'),game=stage(),set=workshop(game.scene,year,meshes=>new Batches(game.scene,meshes)),placed=new HouseRow(set,year,new HousePaint(game.scene),{},new BuildingGeometryCache(0));
    finish(placed.placing(pack));
    expect(total(set.meshes)).toEqual(total(shop.meshes));expect(set.meshes.map(m=>m.name)).toEqual(shop.meshes.map(m=>m.name));
    expect(set.colliders).toHaveLength(shop.colliders.length);expect(set.tops).toHaveLength(shop.tops.length);
    expect([...placed.walls.keys()]).toEqual([...row.walls.keys()]);
    for(const [i,mesh] of set.meshes.entries()){
      const built=shop.meshes[i],material=mesh.material as StandardMaterial,own=built.material as StandardMaterial;
      expect([material.name,material.alpha,material.backFaceCulling,mesh.receiveShadows,mesh.isPickable]).toEqual([own.name,own.alpha,own.backFaceCulling,built.receiveShadows,built.isPickable]);
      if(!mesh.getTotalVertices())continue;
      const a=mesh.getVerticesData('position')!,at=built.getVerticesData('position')!,m=built.computeWorldMatrix(true),p=new Vector3();let worst=0;
      for(let k=0;k<at.length;k+=3){Vector3.TransformCoordinatesFromFloatsToRef(at[k],at[k+1],at[k+2],m,p);worst=Math.max(worst,Math.abs(a[k]-p.x),Math.abs(a[k+1]-p.y),Math.abs(a[k+2]-p.z));}
      expect(worst).toBeLessThan(3e-4);
      const box=mesh.getBoundingInfo().boundingBox,low=[Infinity,Infinity,Infinity];for(let k=0;k<a.length;k++)low[k%3]=Math.min(low[k%3],a[k]);
      expect(Math.abs(box.minimumWorld.x-low[0])+Math.abs(box.minimumWorld.y-low[1])+Math.abs(box.minimumWorld.z-low[2])).toBeLessThan(1e-3);
    }
    for(const s of [game,bench,{scene,engine}]){s.scene.dispose();s.engine.dispose();}
  });
  it('keeps a block of corners until the last mesh in it has gone',()=>{
    const {engine,scene}=stage(),shop=workshop(scene,2025,meshes=>new NotedBatches(scene,meshes)),row=new HouseRow(shop,2025,new HousePaint(scene),assets,new BuildingGeometryCache(0)),b=buildingModelsAt(data,2025).find(b=>b.eraModel)!;
    finish(row.adding(b));finish(row.finishing() as Generator<void,void>);
    const pack=openHouses(packHouses(2025,'x',[b.id],{meshes:shop.meshes,batches:shop.batches,walls:row.walls,colliders:[],tops:[],imported:[],towers:[]},shop.mats,m=>m[0]==='city'?shop.mats[m[1] as string]:madeBy(scene,m)),2025,'x');
    const [block]=packedBlocks(pack,finish(unfold(pack))),upload=uploadBlock(scene,block.bytes),meshes=block.meshes.map(s=>{const m=new Mesh('m',scene);upload(m,s);return m;}).filter(m=>m.geometry);
    expect(meshes.length).toBeGreaterThan(1);
    const buffer=meshes[0].geometry!.getVertexBuffer('position')!.getBuffer()!;
    for(const m of meshes)expect(m.geometry!.getVertexBuffer('normal')!.getBuffer()).toBe(buffer);
    for(const m of meshes.slice(1))m.dispose();
    expect(buffer.references).toBe(Object.keys(meshes[0].geometry!.getVertexBuffers()!).length);
    meshes[0].dispose();expect(buffer.references).toBe(0);
    scene.dispose();engine.dispose();
  });
});
