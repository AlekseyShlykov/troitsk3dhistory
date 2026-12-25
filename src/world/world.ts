import type {Scene} from '@babylonjs/core/scene';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh';
import type {Material} from '@babylonjs/core/Materials/material';
import type {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {BuildingGeometryCache} from '../buildings/geometry-cache';
import {entranceDesign,entranceSurface} from '../buildings/entrance';
import {BUILDING_MODEL_YEAR,buildingModelsAt} from '../buildings/presentation';
import {Batches} from '../environment/batch';
import {bookshopMaterials} from '../environment/bookshop-materials';
import {plantSeen,plantWood,seenTrees,streetFurniture,woodTreesInSteps} from '../environment/generator';
import type {EraGround} from '../environment/ground-loader';
import {lawnHeight} from '../environment/lawn';
import {material,named,plazaMaterial} from '../environment/materials';
import {addPaving,addTerrain,pavingHeights,type PackedGround} from '../environment/packed-ground';
import {renderBookshop} from '../environment/render-bookshop';
import {renderRoadMarkings,roadPaint} from '../environment/road-markings';
import {grow,rectDistance,sectorKey,sectorRect,SECTOR,type Rect} from '../environment/sector';
import {lampLights,streetLights,type LightSource,type StandingLamp} from '../environment/street-lights';
import {placedCar,renderVehicles,type VehicleAssets,type VehiclePlacement} from '../environment/vehicles';
import {CollisionWorld,type Collider} from '../player/collision';
import {landAt,landmarksAt,roadsAt,terrainCutsAt} from '../timeline/environment';
import {cityPaint} from './city-materials';
import {confidenceColors} from './confidence';
import {buildProps,nothing,recorded,share,type Contents,type Part,type Workshop} from './contents';
import {installTerrainCuts} from './elevation';
import type {HousePack} from './house-pack';
import {HousePaint,HouseRow,type HouseAssets} from './houses';
import {ensembles,type Layout} from './layout';
import {center} from './math';
import {SpatialIndex} from './spatial-index';
import {fadeOf,quietly,releaseArrays,Shapes} from './upload';
import {WalkGround} from './walk-ground';
import type {Building,Confidence,Entrance,Point,Settings,WorldData,Year} from './types';
import {DEFAULT_YEAR} from './types';

/** Built this much beyond the drawing distance, so that nothing appears in view. */
export const MARGIN=48;
/** Kept this much longer: turning back must not build the same street again. */
const KEEP=230;
/** The walk begins when this much around it stands; the rest comes out of the haze by and by. */
export const NEAR=250;
/** Ground is fetched this much ahead of being needed. */
const AHEAD=200;

/** A part of the city that is built and left behind as a whole. */
interface Unit extends Part {
  key:string;state:'away'|'building'|'ready';
  /** Square sectors stand on their ground; long things and the boulevard bring their own heights. */
  square:boolean;special?:(shop:Workshop)=>void;
  meshes:Mesh[];casters:Mesh[];row?:HouseRow;
  /** Its houses on their way. Opened, they are finished ones, or nothing when they are to be built here. */
  houses?:{open?:()=>HousePack|undefined};
  /** Fine detail, left out when it is farther than its range. */
  thin:{mesh:Mesh;box:Rect;range:number;on:boolean}[];
}
/** Opening a year works this many milliseconds at a time; then the page may draw and answer. */
const STRETCH=24;
export type Progress=(share:number,message:string)=>Promise<void>;
const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
/** Let the browser draw and answer, then go on at once: a timer would wait four milliseconds each time. */
const turns=typeof document!=='undefined'&&typeof MessageChannel!=='undefined'?new MessageChannel():undefined;
const breathe=()=>turns?new Promise<void>(resolve=>{turns.port1.addEventListener('message',()=>resolve(),{once:true});turns.port1.start();turns.port2.postMessage(0);}):pause(0);
const around=(key:string)=>{const [i,j]=key.split(':').map(Number);return [-1,0,1].flatMap(a=>[-1,0,1].map(b=>(i+a)+':'+(j+b)));};
/** What throws a shadow worth drawing: not the ground, glass, wire or leaves. */
const castsShadow=(m:Mesh)=>{
  const n=m.name;
  return !m.isBlocked&&m.getTotalVertices()>0&&!/network|-wall-facade-|-wall-panel-window-pane|-wire$/.test(n)&&
    !/^(street-light-|dem-relief|stop-glass-|civic-glazing|leaves-|civic-window)/.test(n)&&(!n.startsWith('panel-')||/^panel-balcony-(slabs|cheeks|parapets)/.test(n));
};

/** The city of one year around the walker. Sectors within the drawing distance exist, others are
 * built a few milliseconds a frame as the walk goes on, and those left behind are given up. */
export class World {
  readonly collision=new CollisionWorld();
  readonly buildingGeometry=new BuildingGeometryCache();
  buildings:Building[]=[];year:Year=DEFAULT_YEAR;switchMs=0;
  lightSources:LightSource[]=[];lamps:StandingLamp[]=[];lampCount=0;
  treeCounts={forest:0,observed:0};
  fleetPlacements:VehiclePlacement[]=[];
  fleetStats={vehicles:0,models:0,source:'procedural fallback'};
  research=false;
  /** Changes whenever a sector comes or goes. */
  version=0;
  /** Called once for every material of the city before it is first drawn. */
  onMaterial?:(m:StandardMaterial)=>void;
  /** A sector's ground could not be fetched; it is tried again later. */
  onTrouble?:(error:unknown)=>void;
  private ground=new WalkGround();
  private units=new Map<string,Unit>();
  private queue:Unit[]=[];
  /** Whose files are still to be asked for, the nearest last. */
  private wanted:Unit[]=[];
  private current?:{unit:Unit;steps:Generator<void,void>};
  private packs=new Map<string,{open?:()=>PackedGround;pack?:PackedGround}>();
  private era?:EraGround;
  private focusAt?:[number,number,number];
  private trash:Mesh[]=[];private untidy=false;
  /** Meshes whose shaders are still to be asked for, while a place is made ready. */
  private fresh?:Mesh[];
  private mats:Record<string,StandardMaterial>={};
  private squareFinish?:ReturnType<typeof bookshopMaterials>;
  private paint:HousePaint;private shapes:Shapes;private models:HouseAssets={};
  private materials=new Set<StandardMaterial>();private thawed=0;
  private originalMaterials=new Map<Mesh,StandardMaterial>();
  private researchMaterials=new Map<Confidence,StandardMaterial>();
  private entrances=new SpatialIndex<{building:Building;entry:Entrance}>();
  constructor(readonly scene:Scene,readonly data:WorldData,private houseModels:()=>Promise<HouseAssets>=async()=>({}),private vehicles?:VehicleAssets){
    this.collision.bounds=data.meta.bounds;this.collision.areas=data.meta.playableAreas;
    this.paint=new HousePaint(scene);this.shapes=new Shapes(scene);
  }

  /** Give up the city on display and build another year, or the same one anew, around `at`. */
  async open(year:Year,settings:Settings,at:Point,ground:Promise<EraGround>,onProgress:Progress,signal?:AbortSignal){
    const start=performance.now();
    await onProgress(0,'Подготавливаем город…');
    const era=await ground;
    if(signal?.aborted)return false;
    const steadily=async(steps:Generator<void,void>,from:number,to:number,message:string)=>{
      await onProgress(from,message);let n=0;
      for(let until=performance.now()+STRETCH;!steps.next().done;)if(performance.now()>until){
        await onProgress(from+(to-from)*(1-.9**++n),message);await breathe();
        if(signal?.aborted)return false;
        until=performance.now()+STRETCH;
      }
      return true;
    };
    if(!await steadily(this.closing(),.02,.05,'Подготавливаем город…'))return false;
    this.year=year;this.era=era;
    if(!await steadily(this.preparing(year),.05,.09,'Прокладываем дороги и тротуары…'))return false;
    if(!await steadily(this.settling(year,settings.vegetation,era.layout),.09,.15,'Соединяем дороги и тротуары…'))return false;
    await this.arrive(at,Math.min(NEAR,settings.renderDistance),onProgress,signal,.15);
    this.switchMs=performance.now()-start;
    return !signal?.aborted;
  }
  /** Ground levels and paint of a year. */
  private *preparing(year:Year):Generator<void,void>{
    // Evidenced local earthworks (e.g. walled drive cuts) must exist before any
    // terrain-following geometry or grounding is generated for this period.
    installTerrainCuts(terrainCutsAt(this.data,year));
    const roads=roadsAt(this.data,year);yield;
    this.ground.soil=lawnHeight(roads);yield;
    const paint=cityPaint(this.scene,year);
    while(!this.step(()=>{const {done,value}=paint.next();if(done)this.mats=value;return done;}))yield;
    yield;
    this.step(()=>{this.squareFinish=bookshopMaterials(this.scene,this.mats,year);});
  }
  /** Take over the same year with some places changed. What stands elsewhere stays; the changed squares
   * are built anew where they lie, a little at a time. False when another year came in between. */
  async amend(era:EraGround,vegetation:number){
    const was=this.era;if(!was||era===was)return false;
    const edits=[was.edited,era.edited].filter(e=>!!e),everything:Rect=[-Infinity,-Infinity,Infinity,Infinity];
    const changed=edits.length?edits.flatMap(e=>e.areas):[everything],squares=edits.length?edits.flatMap(e=>e.sectors):[...was.sectors,...era.sectors],year=this.year;this.era=era;
    const steps=this.settling(year,vegetation,era.layout,changed);
    for(let until=performance.now()+6;!steps.next().done;)if(performance.now()>until){
      await pause(12);if(this.era!==era)return false;
      until=performance.now()+6;
    }
    for(const key of squares){this.packs.delete(key);this.ground.unpave(key);}
    return true;
  }
  /** Share everything out by sectors. Nothing is drawn yet. `changed`: only there does anything differ from what stands. */
  private *settling(year:Year,vegetation:number,layout:Layout,changed?:Rect[]):Generator<void,void>{
    const {data}=this,units=new Map<string,Unit>();
    this.buildings=buildingModelsAt(data,year);yield;
    const wood=yield* woodTreesInSteps(data,layout.trees,vegetation),seen=seenTrees(data,year,layout.trees.withheld);yield;
    this.treeCounts={forest:wood.filter(t=>t.kind!==2).length,observed:seen.length};
    this.lamps=layout.lamps;this.lightSources=[...layout.lamps.flatMap(lampLights),...layout.globes];
    this.lampCount=this.lamps.length+landmarksAt(data,year).filter(l=>l.kind==='globe-lamp').length;
    this.fleetPlacements=layout.cars.map(placedCar);
    this.fleetStats={vehicles:this.fleetPlacements.length,models:new Set(this.fleetPlacements.map(c=>c.model+'/'+c.texture)).size,source:this.vehicles?'CC0 imported templates':'procedural fallback'};
    yield;
    const furniture=streetFurniture(data,year,!this.vehicles);yield;
    const stripes=roadPaint(data,year);yield;
    const contents:Contents={...recorded(data,year,this.buildings),wood,seen,furniture,lamps:layout.lamps,cars:this.fleetPlacements,stripes};yield;
    const parts=share(contents);yield;
    for(const key of this.era!.sectors)if(!parts.has(key))parts.set(key,{contents:nothing(),reach:[...sectorRect(key)]});
    for(const [key,part] of parts){
      const square=!key.startsWith('long:');
      if(this.era!.sectors.has(key)){const r=sectorRect(key);grow(part.reach,[r[0],r[1]]);grow(part.reach,[r[2],r[3]]);}
      units.set(key,{...part,key,square,state:'away',meshes:[],casters:[],thin:[]});
    }
    for(const {key,model,prefix} of ensembles(data,year)){
      this.ground.deck(key,model.decks);
      const reach:Rect=[Infinity,Infinity,-Infinity,-Infinity];
      for(const p of model.parts){const r=Math.max(...p.size)/2;grow(reach,[p.at[0]-r,p.at[2]-r]);grow(reach,[p.at[0]+r,p.at[2]+r]);}
      if(model.parts.length)units.set(key,{key,reach,contents:nothing(),square:false,state:'away',meshes:[],casters:[],thin:[],special:shop=>{
        shop.colliders.push(...model.colliders);
        renderBookshop(this.scene,model,this.squareFinish!,shop.batches,prefix);
      }});
    }
    yield;
    const touched=({reach:r}:Unit)=>changed!.some(a=>a[0]<=r[2]&&a[2]>=r[0]&&a[1]<=r[3]&&a[3]>=r[1]);
    for(const [key,u] of this.units){
      const next=units.get(key);
      if(next&&!touched(u)&&!touched(next)){u.contents=next.contents;units.set(key,u);}
      else if(u.state!=='away')this.leave(u);
    }
    this.units=units;this.queue=[];this.wanted=[];this.focusAt=undefined;
    this.entrances=new SpatialIndex();
    for(const building of this.buildings)for(const entry of building.entrances?.value??[]){
      const d=entranceDesign(building,entry,BUILDING_MODEL_YEAR),r=Math.max(12,d.width+(d.sideRamp?.length??0),d.landingDepth+(d.straightRamp?.length??d.steps*d.tread),d.returnRamp?.outerEnd??0,d.returnRamp?.innerEnd??0)+2;
      this.entrances.add({building,entry},[entry.position[0]-r,entry.position[1]-r,entry.position[0]+r,entry.position[1]+r]);
    }
  }

  /** Build everything within the drawing distance of a place before it is shown.
   * `from`: the share of the whole work that is behind already. */
  async arrive(at:Point,distance:number,onProgress?:Progress,signal?:AbortSignal,from=0){
    this.focus(at,distance);
    const due=this.queue.concat(this.current?.unit??[]),total=Math.max(1,due.length);let last=performance.now();
    this.fresh=[];
    while(this.pending){
      if(signal?.aborted)return;
      if(!this.work(STRETCH)&&!this.warm(8))await pause(8);
      const now=performance.now();
      if(now-last<90){await breathe();continue;}
      last=now;
      // A part that has come over the network but is not built yet counts for a third.
      const share=due.reduce((n,u)=>n+(u.state==='ready'?1:u.state==='building'||this.arrived(u)?.35:0),0)/total;
      if(this.focusAt)this.focus(at,distance);
      await onProgress?.(from+(.99-from)*share,this.pending>total*.55?'Строим дома…':'Добавляем деревья и сады…');
      await breathe();
    }
    while(this.warm(STRETCH)&&!signal?.aborted)await breathe();
    this.fresh=undefined;
    await onProgress?.(1,'Город готов');
  }
  /** Have the shaders of new meshes made while the rest is still built or on its way: they are
   * compiled beside the page, and the first picture need not wait for them. */
  private warm(budget:number){
    const list=this.fresh,end=performance.now()+budget;if(!list?.length)return false;
    do{
      const mesh=list.pop()!;
      if(!mesh.isDisposed()&&mesh.isEnabled())mesh.isReady(true);
    }while(list.length&&performance.now()<end);
    return true;
  }
  /** Call every frame: follows the walker and works for about `budget` milliseconds. */
  stream(at:Point,distance:number,budget:number){
    if(!this.era)return;
    const f=this.focusAt;
    if(!f||Math.hypot(at[0]-f[0],at[1]-f[1])>7||f[2]!==distance)this.focus(at,distance);
    if(this.thawed&&!--this.thawed)for(const m of this.materials)this.freeze(m);
    if(!this.work(budget))this.tidy(budget);
  }
  /** Sectors that should be on display and are not finished. */
  get pending(){return this.queue.length+(this.current?1:0);}
  /** Distance to the nearest place that should already be there. */
  urgency([x,z]:Point){
    let d=Infinity;
    for(const u of this.current?[...this.queue,this.current.unit]:this.queue)d=Math.min(d,rectDistance(u.reach,x,z));
    return d;
  }
  /** Whether something in view of a place is still to be built. */
  away([x,z]:Point,distance:number){
    for(const u of this.units.values())if(u.state!=='ready'&&rectDistance(u.reach,x,z)<distance)return true;
    return false;
  }
  /** Take another look at what is near: queue what is missing, give up what is far behind. */
  private focus([x,z]:Point,distance:number){
    this.focusAt=[x,z,distance];
    const near=distance+MARGIN,wanted:[number,Unit][]=[],ahead:[number,Unit][]=[];
    for(const u of this.units.values()){
      const d=rectDistance(u.reach,x,z);
      if(d<near){if(u.state==='away')wanted.push([d,u]);}
      else if(d>near+KEEP&&u.state!=='away')this.leave(u);
      if(u.state==='away'&&d<near+AHEAD)ahead.push([d,u]);
    }
    // The nearest first: they decide when the walk can begin.
    this.wanted=ahead.sort((a,b)=>b[0]-a[0]).map(w=>w[1]);
    this.queue=wanted.sort((a,b)=>a[0]-b[0]).map(w=>w[1]);
    for(const u of this.shown)this.thin(u);
    const far=(key:string,more:number)=>rectDistance(sectorRect(key),x,z)>near+KEEP+more*SECTOR;
    for(const key of [...this.ground.paved])if(far(key,1))this.ground.unpave(key);
    // Squares ahead ask for their neighbours as well: those must not be given up only to be fetched again.
    for(const key of [...this.packs.keys()])if(far(key,2))this.packs.delete(key);
  }
  /** Leave out what is thinner than a pixel from here. */
  private thin(u:Unit){
    const f=this.focusAt;if(!f)return;
    for(const t of u.thin){const near=rectDistance(t.box,f[0],f[1])<t.range;if(near!==t.on)t.mesh.setEnabled(t.on=near);}
  }
  /** Things near the edge of a sector stand on the paving of the next one. */
  private fetchFor(sector:string){
    for(const key of around(sector)){
      if(!this.era!.sectors.has(key)||this.packs.has(key)||key!==sector&&this.ground.has(key))continue;
      const entry:{open?:()=>PackedGround}={},era=this.era!;this.packs.set(key,entry);
      era.sector(key).then(open=>{entry.open=open;},async error=>{
        await pause(4000);if(this.packs.get(key)===entry){this.packs.delete(key);this.focusAt=undefined;}
        this.onTrouble?.(error);
      });
    }
  }
  /** Houses that the build has finished come as a file. Any others are built here from their models. */
  private fetchHouses(u:Unit){
    if(u.houses||!u.contents.buildings.length)return;
    const entry:Unit['houses']=u.houses={},ids=u.contents.buildings.map(b=>b.id).join();
    const local=async():Promise<()=>HousePack|undefined>=>{this.models=await this.houseModels();return ()=>undefined;};
    Promise.resolve(this.era!.houses?.(u.key)).then((open):(()=>HousePack|undefined)|Promise<()=>HousePack|undefined>=>open?()=>{
      const pack=open();if(pack.ids.join()!==ids)throw Error('Other houses in '+u.key);
      return pack;
    }:local()).catch(error=>{console.warn('Houses of '+u.key+' are built in the browser',error);return local();}).then(open=>{entry.open=open;},async error=>{
      await pause(4000);if(u.houses===entry){u.houses=undefined;this.focusAt=undefined;}
      this.onTrouble?.(error);
    });
  }
  private arrived(u:Unit){
    if(u.contents.buildings.length&&!u.houses?.open)return false;
    return !u.square||around(u.key).every(key=>{
      if(!this.era!.sectors.has(key))return true;
      const p=this.packs.get(key);return !!(p?.open||p?.pack)||key!==u.key&&this.ground.has(key);
    });
  }
  /** Returns false when there is nothing to do, or everything waits for the network. */
  private work(budget:number){
    const end=performance.now()+budget,painted=this.scene.textures.length;
    // Asking for a file takes the browser a millisecond or two, and a new row of squares wants twenty.
    for(let u;(u=this.wanted.pop());){if(u.state!=='away')continue;if(u.square)this.fetchFor(u.key);this.fetchHouses(u);if(performance.now()-end>-budget*.6)break;}
    do{
      if(!this.current){
        const i=this.queue.findIndex(u=>this.arrived(u));if(i<0)return false;
        const [unit]=this.queue.splice(i,1);
        unit.state='building';this.current={unit,steps:this.build(unit)};
      }
      const {unit,steps}=this.current;let done=true;
      try{done=!!this.step(()=>steps.next()).done;}
      catch(error){console.error('Sector '+unit.key+' is incomplete',error);}
      if(done){this.current=undefined;unit.state='ready';this.fresh?.push(...unit.meshes);}
      // Textures are paid for later, on the graphics card: a few of them are enough for one frame.
    }while(performance.now()<end&&(budget>=STRETCH||this.scene.textures.length<painted+4));
    return true;
  }
  /** One uninterrupted piece of building work; new materials are made ready for drawing after it. */
  private step<T>(work:()=>T){
    // The scene announces a new material in a later task, when it may have been drawn already
    // and nobody knows who made it. Its number tells at once.
    const before=this.scene.getUniqueId();
    try{return quietly(this.scene,work,false);}
    finally{quietly(this.scene,()=>{
      for(const m of this.scene.materials as StandardMaterial[]){
        // Babylon can lazily create its default material during geometry merging. It belongs to
        // the scene (and later character import), not to the city.
        if(m.uniqueId<before||m.name==='default material')continue;
        this.materials.add(m);this.onMaterial?.(m);if(!this.thawed)this.freeze(m);
        // The first question for its place on the wall makes Babylon look through every mesh for
        // others that wear this texture. Nobody does yet: ask while that is held back.
        for(const t of m.getActiveTextures())t.getTextureMatrix();
      }
    },false);}
  }
  /** Colours and textures of the city do not change: Babylon need not check them for every mesh of
   * every frame. The lamps are the exception, they follow the clock. */
  private freeze(m:StandardMaterial){if(m.name!=='lamp-diffuser')m.checkReadyOnlyOnce=true;}
  /** After a change that needs other shaders, such as shadows switched on or off. */
  thaw(){this.thawed=120;for(const m of this.materials)m.checkReadyOnlyOnce=false;}

  private pave(key:string,pack:PackedGround){
    const box:Rect=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=0;i<pack.xyz.length;i+=3)grow(box,[pack.xyz[i],pack.xyz[i+2]]);
    this.ground.pave(key,box,pavingHeights(pack));
  }
  private *build(u:Unit):Generator<void,void>{
    const {scene,year,mats}=this,{contents:c,meshes}=u,colliders:Collider[]=[];
    const batches=new Batches(scene,meshes,this.shapes),height=(x:number,z:number)=>this.heightAt(x,z)-.005;
    const shop:Workshop={scene,batches,mats,shapes:this.shapes,meshes,colliders,tops:[],ground:(x,z)=>this.ground.at(x,z)};
    // Free each piece as soon as it is on the graphics card.
    let sent=0;const send=()=>{releaseArrays(meshes.slice(sent));sent=meshes.length;};
    this.collision.add(u.key,colliders);
    if(u.square){
      for(const key of around(u.key)){
        const p=this.packs.get(key);if(!p||this.ground.has(key)&&key!==u.key)continue;
        if(!p.pack){p.pack=p.open!();yield;}
        if(!this.ground.has(key)){this.pave(key,p.pack);yield;}
      }
      const own=this.packs.get(u.key)?.pack;
      if(own){
        for(const _ of addTerrain(scene,meshes,mats.grass,own)){send();yield;}
        for(const _ of addPaving(scene,meshes,own,key=>this.groundFinish(key))){send();yield;}
        this.packs.delete(u.key);
      }
    }
    if(u.special){u.special(shop);send();yield;}
    const row=u.row=new HouseRow(shop,year,this.paint,this.models,this.buildingGeometry),finished=u.houses?.open?.();
    if(finished)for(const _ of row.placing(finished)){send();yield;}
    else for(const b of c.buildings){for(const _ of row.adding(b))yield;send();yield;}
    u.houses=undefined;
    for(const _ of row.finishing()){send();yield;}
    send();
    for(const walls of row.walls.values())for(const wall of walls)this.originalMaterials.set(wall,wall.material as StandardMaterial);
    yield;
    for(const _ of buildProps(c,year,shop)){send();yield;}
    // From here on lamps, cars and people stand on decks and steps as well.
    if(!u.special)this.ground.deck(u.key,shop.tops);
    let n=0;
    for(const t of c.wood){plantWood(t,shop.ground(t.x,t.z),batches,mats,colliders);if(++n%60===0)yield;}
    for(const t of c.seen){plantSeen(t,shop.ground(...t.position),batches,mats,colliders);if(++n%40===0)yield;}
    for(const f of c.furniture)f.place(batches,mats,colliders,shop.ground);
    yield;
    if(c.lamps.length)streetLights(scene,c.lamps,mats.lampFrame,mats.light,colliders,meshes,u.key);
    if(this.vehicles&&c.cars.length)renderVehicles(scene,c.cars,this.vehicles,meshes,shop,height,this.shapes);
    renderRoadMarkings(c.stripes,mats.markings,shop.ground,meshes,u.key);
    send();yield;
    for(const _ of batches.finishing()){send();yield;}
    send();
    u.casters=meshes.filter(castsShadow);
    for(const mesh of meshes){
      const range=fadeOf(mesh);if(range===undefined)continue;
      const {minimumWorld:a,maximumWorld:b}=mesh.getBoundingInfo().boundingBox;
      u.thin.push({mesh,range,box:[a.x,a.z,b.x,b.z],on:true});
    }
    this.thin(u);
    if(this.research)this.colour(u,true);
    this.version++;
  }
  private groundFinish(key:string){
    if(!key.startsWith('plaza:'))return this.squareFinish!.get(key);
    // The key also names the square; its look depends on the style alone.
    const style=key.split(':')[1] as Parameters<typeof plazaMaterial>[1];
    return named(this.scene,'plaza-'+style,()=>plazaMaterial(this.scene,style));
  }
  private leave(u:Unit){
    if(this.current?.unit===u){this.current.steps.return();this.current=undefined;}
    for(const mesh of u.meshes){mesh.setEnabled(false);this.originalMaterials.delete(mesh);}
    this.trash.push(...u.meshes);u.meshes=[];u.casters=[];u.thin=[];u.row=undefined;u.houses=undefined;u.state='away';
    this.collision.remove(u.key);if(!u.special)this.ground.undeck(u.key);this.version++;this.untidy=true;
  }
  /** Free time goes to disposing of what was left behind. */
  private tidy(budget:number){
    const end=performance.now()+budget/2;
    while(this.trash.length&&performance.now()<end)this.trash.pop()!.dispose(false,false);
    if(this.trash.length||!this.untidy||this.current)return;
    this.untidy=false;this.sweep();
  }
  /** Materials and textures that nothing on display uses any more. */
  private sweep(){
    const used=new Set<Material|null>([...Object.values(this.mats),...this.originalMaterials.values(),...this.researchMaterials.values()]);
    for(const mesh of this.scene.meshes)used.add(mesh.material);
    const idle=[...this.materials].filter(m=>!used.has(m));if(!idle.length)return;
    const gone=new Set<Material>(idle),needed=new Set<BaseTexture>();
    for(const m of this.scene.materials)if(!gone.has(m))for(const t of m.getActiveTextures())needed.add(t);
    for(const m of idle){
      const own=m.getActiveTextures().filter(t=>!needed.has(t));
      m.dispose(false,false);this.materials.delete(m);for(const t of own)t.dispose();
    }
    this.paint.keep(m=>this.materials.has(m));
  }

  setResearch(on:boolean){
    this.research=on;
    for(const u of this.units.values())if(u.state!=='away')this.colour(u,on);
  }
  private colour(u:Unit,on:boolean){
    for(const b of u.contents.buildings)for(const mesh of u.row?.walls.get(b.id)??[]){
      if(!on){mesh.material=this.originalMaterials.get(mesh)??mesh.material;continue;}
      const confidence=b.completed.confidence;let m=this.researchMaterials.get(confidence);
      if(!m){
        m=material(this.scene,'research-'+confidence,confidenceColors[confidence]);m.alpha=.92;m.backFaceCulling=false;
        this.researchMaterials.set(confidence,m);this.materials.add(m);
      }
      mesh.material=m;
    }
  }
  nearestBuilding(position:[number,number],max=30) {
    let nearest:Building|undefined,dist=max;
    for(const b of this.buildings) {
      const c=center(b.footprint),d=Math.hypot(c[0]-position[0],c[1]-position[1]);
      if(d<dist){dist=d;nearest=b;}
    }
    return nearest;
  }
  groundAt(x:number,z:number,approachY?:number){return this.ground.at(x,z,approachY);}
  heightAt(x:number,z:number,approachY?:number){
    let ground=this.groundAt(x,z,approachY)+.005;
    for(const {building:b,entry} of this.entrances.at(x,z)) {
      const height=entranceSurface(b,entry,x,z,BUILDING_MODEL_YEAR);if(height!==null)ground=Math.max(ground,height+.005);
    }
    return ground;
  }
  private get shown(){return [...this.units.values()].filter(u=>u.state!=='away');}
  get meshes():Mesh[]{return this.shown.flatMap(u=>u.meshes);}
  get sectors(){return {all:this.units.size,shown:this.shown.length,pending:this.pending,here:this.focusAt&&sectorKey(this.focusAt[0],this.focusAt[1])};}
  get importedBuildings(){return this.shown.flatMap(u=>u.row?.imported??[]);}
  get authoredTowers(){return this.shown.flatMap(u=>u.row?.towers??[]);}
  get coverage(){return {roads:roadsAt(this.data,this.year).length,footways:roadsAt(this.data,this.year).filter(r=>['footway','path','cycleway','pedestrian'].includes(r.kind)).length,forests:landAt(this.data,this.year).filter(l=>['forest','wood'].includes(l.kind)).length};}
  buildingDiagnostics(id:string){
    let shapeHash=2166136261;
    const meshes=this.shown.flatMap(u=>u.row?.walls.get(id)??[]);
    for(const mesh of meshes)for(const value of [...mesh.getVerticesData('position')??[],...mesh.getIndices()??[]])shapeHash=Math.imul(shapeHash^Math.round(value*10000),16777619)>>>0;
    return {shapeHash,meshes:meshes.length,materials:[...new Set(meshes.map(m=>m.material?.name))]};
  }
  /** Shadow casters whose sector comes within `range` metres of a place. */
  *castersNear(x:number,z:number,range:number):Generator<AbstractMesh>{
    for(const u of this.units.values())if(u.casters.length&&rectDistance(u.reach,x,z)<=range)yield* u.casters;
  }
  /** Give up everything on display. Between the steps the city is neither the old nor the new one. */
  private *closing():Generator<void,void>{
    this.current?.steps.return();this.current=undefined;this.queue=[];this.wanted=[];
    for(const u of this.units.values()){for(const mesh of u.meshes)mesh.dispose(false,false);this.collision.remove(u.key);yield;}
    let n=0;
    for(const mesh of this.trash){mesh.dispose(false,false);if(++n%50===0)yield;}
    for(const mat of this.materials){mat.dispose(false,true);if(++n%20===0)yield;}
    this.shapes.dispose();this.units.clear();this.packs.clear();this.ground.clear();this.trash=[];this.materials.clear();this.untidy=false;
    this.originalMaterials.clear();this.researchMaterials.clear();this.paint=new HousePaint(this.scene);this.focusAt=undefined;this.era=undefined;this.version++;
  }
  dispose(){for(const _ of this.closing()){/* all at once */}this.buildingGeometry.clear();}
}
