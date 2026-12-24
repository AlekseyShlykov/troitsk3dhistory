import type {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {eraGeometry} from '../buildings/era-model';
import {buildingModelsAt} from '../buildings/presentation';
import {siteGeometry} from '../buildings/site-model';
import {buildingSolids} from '../buildings/solids';
import {NoBatches} from '../environment/batch';
import {bookshopSquare} from '../environment/bookshop-square';
import {plantWood,seenTrees,plantSeen,standingTrees,streetFurniture,woodTrees,type Standing} from '../environment/generator';
import {lampLayout,type Lamp} from '../environment/lamp-layout';
import {sirenevyBoulevard} from '../environment/sirenevy-boulevard';
import {globeLights,streetLightSolid,type LightSource,type StandingLamp} from '../environment/street-lights';
import {fleetLayout,type ParkedCar} from '../environment/vehicles';
import {landmarksAt,spacesAt} from '../timeline/environment';
import {stageAt} from '../timeline/snapshot';
import {CollisionWorld} from '../player/collision';
import {buildProps,recorded,type Workshop} from './contents';
import {Shapes} from './upload';
import {WalkGround} from './walk-ground';
import type {GroundStrip} from '../environment/surfaces';
import type {SquareModel} from '../environment/bookshop-square';
import type {WorldData,Year} from './types';

/** Where trees, lamps and cars stand. Each choice looks at everything solid in the whole city,
 * so it is made once, by the build, and the game only draws the result sector by sector. */
export interface Layout {trees:Standing;lamps:StandingLamp[];/** Lights of the ornamental globes. */ globes:LightSource[];cars:ParkedCar[]}
/** Lamps are placed between the trees of the usual density. */
const USUAL_DENSITY=.6;

/** The boulevard and the bookshop square are modelled as wholes, each with its own heights. */
export function ensembles(data:WorldData,year:Year):{key:string;model:SquareModel;prefix?:string}[]{
  const space=spacesAt(data,year).find(s=>s.id==='bookshop-plaza-'+year);
  return [{key:'boulevard',model:sirenevyBoulevard(year,landmarksAt(data,year)),prefix:'sirenevy-'},...space?[{key:'square',model:bookshopSquare(space,year)}]:[]];
}

/** Elevation and the cuts of the year must be installed; `walk` holds the finished paving and lawn. */
export function* cityLayout(scene:Scene,data:WorldData,year:Year,walk:WalkGround,vehicles=true):Generator<void,Layout>{
  const ground=(x:number,z:number)=>walk.at(x,z);
  const buildings=buildingModelsAt(data,year),collision=new CollisionWorld(),solids=collision.colliders,walks:GroundStrip[]=[];
  collision.bounds=data.meta.bounds;collision.areas=data.meta.playableAreas;
  const wholes=ensembles(data,year),decks:GroundStrip[]=[];
  for(const {key,model} of wholes){solids.push(...model.colliders);walk.deck(key,model.decks);}
  for(const [i,b] of buildings.entries()){
    const construction=stageAt(b,year)==='construction',site=construction?undefined:siteGeometry(b);
    const {colliders,tops}=buildingSolids(b,year,site,b.cottage?undefined:eraGeometry(b,year,construction));
    solids.push(...colliders);decks.push(...tops);
    if(site)walks.push(...site.surfaces);
    if(i%50===49)yield;
  }
  const plain=new StandardMaterial('layout',scene),meshes:Mesh[]=[],batches=new NoBatches(scene,meshes),mats=new Proxy({},{get:()=>plain}) as Record<string,StandardMaterial>;
  const shop:Workshop={scene,batches,mats,shapes:new Shapes(scene),meshes,colliders:solids,tops:[],ground};
  const clean=()=>{for(const m of meshes)m.dispose(false,false);meshes.length=0;};
  for(const _ of buildProps(recorded(data,year,buildings),year,shop)){clean();yield;}
  clean();walk.deck('layout',decks.concat(shop.tops));
  const trees=standingTrees(data,buildings,year,solids,walks.concat(wholes[0].model.layers.flatMap(l=>l.quads)));
  yield;
  for(const t of woodTrees(data,trees,USUAL_DENSITY))plantWood(t,0,batches,mats,solids);
  for(const t of seenTrees(data,year,trees.withheld))plantSeen(t,0,batches,mats,solids);
  for(const f of streetFurniture(data,year,!vehicles))f.place(batches,mats,solids,ground);
  yield;
  const lamps=lampLayout(data,year,p=>collision.isFree(p,.45)).map((l:Lamp)=>({...l,y:ground(...l.position)}));
  solids.push(...lamps.map(streetLightSolid));
  const globes=landmarksAt(data,year).filter(l=>l.kind==='globe-lamp').flatMap(l=>globeLights(l,ground(...l.position)));
  yield;
  const cars=vehicles?fleetLayout(data,buildings,year,solids).map(({polygon:_p,dimensions:_d,...car})=>car):[];
  plain.dispose();shop.shapes.dispose();walk.undeck('layout');
  return {trees,lamps,globes,cars};
}

/** Compact text of a layout: tree numbers as steps, kinds and heights as one letter each. */
export function packLayout({trees,lamps,globes,cars}:Layout){
  const heights=[...new Set(trees.height)],round=(v:number)=>Math.round(v*1000)/1000;
  if(heights.length>90)throw Error('Too many heights of trees');
  let last=0;
  return JSON.stringify({trees:{steps:trees.at.map(i=>{const d=i-last;last=i;return d;}),kinds:trees.kind.join(''),heights,
    height:trees.height.map(h=>String.fromCharCode(35+heights.indexOf(h))).join(''),withheld:trees.withheld},
    lamps:lamps.map(({id,position:[x,z],yaw,style,basis,y})=>[id,round(x),round(z),round(yaw),style,basis,round(y)]),
    globes:globes.map(g=>[g.x,g.y,g.z,g.radius].map(round)),
    cars:cars.map(({id,model,texture,position:[x,z],yaw,road,parking})=>[id,model,texture,round(x),round(z),Math.round(yaw*1e5)/1e5,road??0,parking??0])});
}
export function openLayout(text:string):Layout{
  const {trees:t,lamps,globes,cars}=JSON.parse(text);let last=0;
  return {trees:{at:t.steps.map((d:number)=>last+=d),kind:Array.from(t.kinds as string,Number) as Standing['kind'],height:Array.from(t.height as string,c=>t.heights[c.charCodeAt(0)-35]),withheld:t.withheld},
    lamps:lamps.map(([id,x,z,yaw,style,basis,y]:[string,number,number,number,Lamp['style'],string,number])=>({id,position:[x,z],yaw,style,basis,y})),
    globes:globes.map(([x,y,z,radius]:number[])=>({x,y,z,radius})),
    cars:cars.map(([id,model,texture,x,z,yaw,road,parking]:[string,string,string,number,number,number,string|0,string|0])=>({id,model,texture,position:[x,z],yaw,...road&&{road},...parking&&{parking}}))};
}
