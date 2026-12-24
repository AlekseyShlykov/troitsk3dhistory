import {chunkGround} from '../environment/mesh-chunks';
import {SpatialIndex} from './spatial-index';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CollisionWorld } from '../player/collision';
import { entranceBrick, facadeMaterial, groundMaterial,bareGround, grassMaterial,leafSpray, loggiaCladding, material, noiseMaterial,wallMaterial,plazaMaterial,panelBalconyGlazing } from '../environment/materials';
import { Batches } from '../environment/batch';
import {bookshopSquare} from '../environment/bookshop-square';
import {bookshopMaterials} from '../environment/bookshop-materials';
import {renderBookshop} from '../environment/render-bookshop';
import { makeTerrain, surfaceMesh, streetFurniture, vegetation } from '../environment/generator';
import {stripHeight,type GroundStrip} from '../environment/surfaces';
import { church, details, footprintMesh } from '../buildings/generator';
import {hippedRoofGeometry} from '../buildings/civic-roof';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { center, hash, terrainHeight } from './math';
import { installTerrainCuts } from './elevation';
import { terrainCutsAt } from '../timeline/environment';
import { stageAt } from '../timeline/snapshot';
import {BUILDING_MODEL_YEAR,buildingModelsAt,buildingFinishAt} from '../buildings/presentation';
import {BuildingGeometryCache} from '../buildings/geometry-cache';
import type { Building, Entrance, Confidence, Settings, WorldData, Year } from './types';
import { DEFAULT_YEAR } from './types';
import { confidenceColors } from './confidence';
import { roadsAt, landAt } from '../timeline/environment';
import {courtsAt,hockeyCourt} from '../environment/courts';
import { buildingDatum,buildingProfile,collisionFootprint } from '../buildings/profile';
import {CottageBatches} from '../buildings/cottage';
import {StillGeometry} from '../buildings/still-geometry';
import {civicVolumeColliders} from '../buildings/civic-profile';
import {constructionFrame,frameAt,towerCrane} from '../buildings/construction';
import { entranceColliders,entranceSurface,entranceDesign,serviceWall } from '../buildings/entrance';
import { towerColliders,towerDetailAt } from '../buildings/tower';
import { renderSiteModel,siteGeometry } from '../buildings/site-model';
import { renderEraModel } from '../buildings/era-model';
import { passageColliders } from '../buildings/passage';
import { renderPlayObject,playObjectGround } from '../environment/play-objects';
import { renderHedge } from '../environment/hedges';
import { renderRoadMarkings } from '../environment/road-markings';
import { hedgesAt } from '../timeline/environment';
import {stopsAt,busShelter} from '../environment/stops';
import {renderWater,waterAt} from '../environment/water';
import {powerLinesAt,renderPowerLines} from '../environment/power-lines';
import {renderTrafficLights,trafficLightsAt} from '../environment/traffic-lights';
import {renderFences} from '../environment/fences';
import {sportsDetails} from '../environment/sports';
import {fencesAt,sportsAt} from '../timeline/environment';
import {lawnHeight} from '../environment/lawn';
import {groundPlan} from '../environment/ground-plan';
import {addTerrain,addPaving,type PackedGround,type PackedHeights} from '../environment/packed-ground';
import {sirenevyBoulevard} from '../environment/sirenevy-boulevard';

import {GroundIndex} from '../environment/ground-index';
import {streetLights,type LightSource} from '../environment/street-lights';
import type {Lamp} from '../environment/lamp-layout';
import {fleetLayout,renderVehicles,type VehicleAssets,type VehiclePlacement} from '../environment/vehicles';
import {spacesAt,landmarksAt,stairGround,renderLandmark} from '../environment/public-spaces';
import {importedPanel,panelAssetFor,panelBlocks,type PanelAssets} from '../buildings/imported-panel';
import {quietly,releaseArrays} from './upload';
import {importedLowPanel,lowPanelFor,type LowPanelAsset} from '../buildings/imported-low-panel';

export class World {
  readonly collision=new CollisionWorld();
  readonly buildingGeometry=new BuildingGeometryCache();
  meshes:Mesh[]=[];buildings:Building[]=[];year:Year=DEFAULT_YEAR;switchMs=0;
  lightSources:LightSource[]=[];lamps:Lamp[]=[];lampCount=0;
  treeCounts={forest:0,observed:0};
  fleetPlacements:VehiclePlacement[]=[];
  fleetStats={vehicles:0,models:0,source:'procedural fallback'};
  importedBuildings:{id:string;sections:number;floors:number;asset:string}[]=[];
  authoredTowers:{id:string;basis:string;floors:number;loggiaEdges:number[];bays:number}[]=[];
  private materials:StandardMaterial[]=[];
  private buildingMeshes=new Map<string,Mesh[]>();
  private originalMaterials=new Map<Mesh,StandardMaterial>();
  private researchMaterials=new Map<Confidence,StandardMaterial>();
  private surfaces:GroundStrip[]=[];
  private prepared?:PackedGround;
  private soil=terrainHeight;
  private pavement?:PackedHeights;
  useGround(ground?:PackedGround){this.prepared=ground;}
  private groundIndex?:GroundIndex;
  private entranceIndex=new SpatialIndex<{building:Building;entry:Entrance}>();
  research=false;
  groundTimings:Record<string,number>={};
  constructor(readonly scene:Scene,readonly data:WorldData,private panelAssets:PanelAssets={},private lowPanelAsset?:LowPanelAsset,private vehicleAssets?:VehicleAssets) {this.collision.bounds=data.meta.bounds;this.collision.areas=data.meta.playableAreas;}
  generate(year:Year,settings:Settings) {
    // Keep synchronous generation available to the editor and settings.
    quietly(this.scene,()=>{for(const _ of this.generation(year,settings)){/* consume phase boundaries */}});
  }
  async generateAsync(year:Year,settings:Settings,onProgress:(value:number,message:string)=>Promise<void>,signal?:AbortSignal){
    let final:{value:number;message:string}|undefined;
    const steps=this.generation(year,settings);
    for(let step=quietly(this.scene,()=>steps.next());!step.done;step=quietly(this.scene,()=>steps.next())){
      const phase=step.value;
      if(signal?.aborted){steps.return();return;}
      if(phase.value===1)final=phase;else await onProgress(phase.value,phase.message);
      if(signal?.aborted){steps.return();return;}
    }
    if(final)await onProgress(final.value,final.message);
  }
  private *generation(year:Year,settings:Settings){
    const start=performance.now();
    yield {value:0,message:'Подготавливаем город…'};
    this.disposeGeometry();this.year=year;this.collision.colliders=[];
    // Babylon can lazily create this during geometry merging. It belongs to
    // the scene (and later character import), not to one disposable era.
    const materialStart=new Set([...this.scene.materials,this.scene.defaultMaterial]);
    const mats:Record<string,StandardMaterial>={
      grass:grassMaterial(this.scene),
      pitch:noiseMaterial(this.scene,'stadium-turf','#448750',1),track:noiseMaterial(this.scene,'stadium-track','#ac6750',1),
      asphalt:groundMaterial(this.scene,'asphalt'),
      path:groundMaterial(this.scene,'path'),ruts:groundMaterial(this.scene,'ruts'),bare:bareGround(this.scene),
      sidewalk:groundMaterial(this.scene,'sidewalk'),
      paving:groundMaterial(this.scene,'paving'),cycleway:groundMaterial(this.scene,'cycleway'),
      curb:groundMaterial(this.scene,'curb'),trim:material(this.scene,'concrete-trim','#ceccbe'),
      stopRoof:material(this.scene,'shelter-flat-roof','#c9c9bd'),stopGlass:material(this.scene,'shelter-glass','#b3c2bd'),stopPaper:material(this.scene,'shelter-paper','#dfdfce'),
      plinth:material(this.scene,'foundation','#8d8d7d'),roof:noiseMaterial(this.scene,'roof','#71776f',3),
      rail:loggiaCladding(this.scene),balconyGlass:panelBalconyGlazing(this.scene),
      panelJoint:material(this.scene,'panel-seam','#989d98'),panelFrame:material(this.scene,'panel-window-frame','#d9deda'),panelGlass:panelBalconyGlazing(this.scene),
      panelTile:wallMaterial(this.scene,'cladding','#a99370'),gasPipe:material(this.scene,'14-gas-pipe','#d7a820'),
      panelWarm:material(this.scene,'panel-occasional-warm-cladding','#aea7a0'),panelGlassWarm:panelBalconyGlazing(this.scene,true),
      door:material(this.scene,'entrance-door','#4f625c'),
      rinkBlue:material(this.scene,'rink-blue','#3678b9'),entryGray:material(this.scene,'entry-gray-metal','#929c9f'),entryWall:material(this.scene,'entry-white-surround','#dedfda'),
      entryBrick:entranceBrick(this.scene),
      utilityWhite:noiseMaterial(this.scene,'utility-white-brick','#d0d1c8',1),bin:material(this.scene,'green-wheelie-bin','#3d6b43'),
      bark:noiseMaterial(this.scene,'rough-bark','#645b46',1),birch:noiseMaterial(this.scene,'birch-bark','#c7c9b6',1),
      crown:noiseMaterial(this.scene,'leaf-crown','#d0d0d0',1,7),leaf0:noiseMaterial(this.scene,'leaf-ash','#657647',1,4),leaf1:noiseMaterial(this.scene,'leaf-linden','#75804d',1,7),leaf2:noiseMaterial(this.scene,'leaf-birch','#83905b',1,12),spruce:noiseMaterial(this.scene,'leaf-spruce','#4d5f3f',2,19),
      spray0:leafSpray(this.scene,0),spray1:leafSpray(this.scene,1),spray2:leafSpray(this.scene,2),
      metal:material(this.scene,'street-metal','#626b63'),light:material(this.scene,'lamp-diffuser','#d7d7b9'),
      wood:noiseMaterial(this.scene,'bench-timber','#877357',1),oxide:material(this.scene,'soviet-paint','#8d6151'),play:material(this.scene,'playground-paint','#638c86'),
      playYellow:material(this.scene,'playground-yellow','#dfc34e'),playRed:material(this.scene,'playground-red','#b54c3d'),
      playBlue:material(this.scene,'playground-blue','#2f78bd'),playTeal:material(this.scene,'playground-teal','#3aa3a6'),playOrange:material(this.scene,'playground-orange','#df7a2c'),
      playGreen:material(this.scene,'playground-fence-green','#2d6e48'),
      granite:noiseMaterial(this.scene,'memorial-granite','#9c8c86',1,511),bronze:material(this.scene,'memorial-bronze','#4b4537'),
      playRedRubber:noiseMaterial(this.scene,'playground-red-rubber','#ad5444',2,77),
      playBlueRubber:noiseMaterial(this.scene,'playground-blue-rubber','#4988a9',2,77),playRubber:noiseMaterial(this.scene,'playground-rubber','#3d4643',2,77),
      water:material(this.scene,'fountain-water','#7aadb2'),pond:material(this.scene,'pond-water','#33463f'),
      car0:material(this.scene,'car-cream','#bfb8a2'),car1:material(this.scene,'car-blue','#708283'),car2:material(this.scene,'car-charcoal','#777c76'),
      carGlass:material(this.scene,'car-windows','#516267'),rubber:material(this.scene,'rubber','#3b403a'),church:material(this.scene,'church-plaster','#dedcc8'),markings:noiseMaterial(this.scene,'road-marking','#e5e3d9',1,713),lampFrame:material(this.scene,'lamp-frame',year===2025?'#919a9b':'#686b67')
    };
    mats.balconyGlass.name='balcony-glass';
    mats.balconyGlass.specularColor.set(.15,.17,.17);mats.balconyGlass.zOffset=-1;mats.carGlass.zOffset=-1;
    mats.stopGlass.alpha=.22;mats.stopGlass.backFaceCulling=false;mats.stopGlass.specularColor.set(.28,.3,.3);
    // Evidenced local earthworks (e.g. walled drive cuts) must exist before any
    // terrain-following geometry or grounding is generated for this period.
    installTerrainCuts(terrainCutsAt(this.data,year));
    this.soil=lawnHeight(roadsAt(this.data,year));
    this.buildings=buildingModelsAt(this.data,year);
    const sites=new Map(this.buildings.filter(b=>stageAt(b,year)!=='construction'&&b.siteModel).map(b=>[b.id,siteGeometry(b)!]));
    this.surfaces=[];this.groundIndex=undefined;this.pavement=undefined;
    yield {value:.08,message:'Прокладываем дороги и тротуары…'};
    const groundStart=performance.now();
    const squareFinish=bookshopMaterials(this.scene,mats,year);
    const boulevard=sirenevyBoulevard(year,landmarksAt(this.data,year));
    const space=spacesAt(this.data,year).find(s=>s.id==='bookshop-plaza-'+year);
    const square=space&&bookshopSquare(space,year);
    const plazas=new Map<string,StandardMaterial>();
    const getMaterial=(key:string)=>{
      if(!key.startsWith('plaza:'))return squareFinish.get(key);
      // The key also names the square; its look depends on the style alone.
      const style=key.split(':')[1];
      if(!plazas.has(style))plazas.set(style,plazaMaterial(this.scene,style as Parameters<typeof plazaMaterial>[1]));
      return plazas.get(style)!;
    };
    const packed=this.prepared?.year===year?this.prepared:undefined;
    this.groundTimings={prepared:packed?1:0,prepareMs:performance.now()-groundStart};
    yield {value:.16,message:'Соединяем дороги и тротуары…'};
    const resolveStart=performance.now();
    const resolved=packed?undefined:groundPlan(this.data,year,this.buildings,sites,boulevard,square,this.soil);
    this.groundTimings.resolveMs=performance.now()-resolveStart;
    yield {value:.34,message:'Создаём рельеф…'};
    const terrainStart=performance.now();
    if(packed)addTerrain(this.scene,this.meshes,mats.grass,packed);
    else this.meshes.push(...chunkGround(makeTerrain(this.scene,this.data.meta.bounds,mats.grass,resolved!.mask,this.soil)));
    this.groundTimings.terrainMs=performance.now()-terrainStart;
    yield {value:.55,message:'Оформляем дороги и газоны…'};
    const meshStart=performance.now();
    if(packed)this.pavement=addPaving(this.scene,this.meshes,packed,getMaterial);
    else{
      const roadGroups=new Map<StandardMaterial,Mesh[]>();
      for(const item of resolved!.layers){
        this.surfaces.push(...item.quads);
        if(!item.quads.length)continue;
        const material=getMaterial(item.material);
        if(!roadGroups.has(material))roadGroups.set(material,[]);
        roadGroups.get(material)!.push(surfaceMesh(this.scene,item.id,item.quads,material,item.solid));
      }
      for(const [mat,meshes] of roadGroups){
        const merged=Mesh.MergeMeshes(meshes,true,true,undefined,false,false);
        if(merged){merged.name=mat.name+'-network';merged.isPickable=false;merged.receiveShadows=true;merged.freezeWorldMatrix();this.meshes.push(...chunkGround(merged));}
      }
    }
    for(const landmark of landmarksAt(this.data,year))this.surfaces.push(...stairGround(landmark),...playObjectGround(landmark));
    this.groundTimings.meshMs=performance.now()-meshStart;
    // Free each part of the city as soon as it is on the graphics card: the peak while
    // building, not the finished scene, is what a small machine runs out of.
    let sent=0;const send=()=>{releaseArrays(this.meshes.slice(sent),mesh=>batches.owns(mesh));sent=this.meshes.length;};
    const batches=new Batches(this.scene,this.meshes),facades=new Map<string,StandardMaterial>(),panes=new Map<string,StandardMaterial>();
    this.collision.colliders.push(...boulevard.colliders);
    renderBookshop(this.scene,boulevard,squareFinish,batches,'sirenevy-');
    if(square){
      this.surfaces.push(...square.decks);
      this.collision.colliders.push(...square.colliders);
      renderBookshop(this.scene,square,squareFinish,batches);
    }
    const modelYear=BUILDING_MODEL_YEAR;
    let built=0;
    const cottages=new CottageBatches(this.scene,this.meshes),still=new StillGeometry(this.scene,this.meshes);
    yield {value:.67,message:'Строим дома…'};
    for(const b of this.buildings) {
      if(b.cottage){
        cottages.add(b,year);
        const {base,bottom}=buildingDatum(b);
        this.collision.colliders.push({id:b.id,polygon:b.footprint,bottom,top:base+b.height.value+1});
        built++;continue;
      }
      const c=center(b.footprint),stage=stageAt(b,year);
      const appearance=b.appearance&&modelYear>=b.appearance.value.from?b.appearance.value:undefined;
      const finish=buildingFinishAt(b,year),tint=finish.wallColor??appearance?.facadeColor??b.architecture?.value.facadeColor;
      const key=finish.materialYear+'-'+finish.facade+'-'+hash(b.id)%3+'-'+(finish.wallColor??b.lowRise?.value.wallColor??tint??'');
      const adapted=stage==='construction'?undefined:panelAssetFor(b,modelYear,this.panelAssets);
      const lowAdapted=stage==='construction'?undefined:lowPanelFor(b,modelYear,this.lowPanelAsset);
      const facade=()=>{if(!facades.has(key))facades.set(key,b.lowRise?wallMaterial(this.scene,b.lowRise.value.kind==='shop'?'metal':'paint',finish.wallColor??b.lowRise.value.wallColor):facadeMaterial(this.scene,finish.materialYear,finish.facade,hash(b.id)%3,tint));return facades.get(key)!;};
      const pane=()=>{
        const name=finish.materialYear+'-'+finish.facade+'-'+hash(b.id)%3;
        if(!panes.has(name))panes.set(name,facadeMaterial(this.scene,finish.materialYear,finish.facade,hash(b.id)%3));
        return panes.get(name)!;
      };
      let height=buildingProfile(b).bodyHeight,buildingBase=0;
      if(b.civic?.value.lowerHeight)height=b.civic.value.lowerHeight;
      if(b.lowRise)height-=b.lowRise.value.roofHeight;
      const fullFrame=stage==='construction'&&frameAt(b,year);
      if(fullFrame)for(const [i,crane] of (fullFrame.cranes??[]).entries()){
        this.collision.colliders.push(towerCrane(b.id+'-crane-'+i,crane,batches,mats));
      }
      if(stage==='construction'&&!fullFrame)height=Math.max(2,height*.35);
      if(b.kind==='church') {
        church(this.scene,b,mats.church,mats.roof,this.meshes,modelYear);height=b.height.value;
      } else {
        if(adapted)this.importedBuildings.push({id:b.id,sections:adapted.sections*panelBlocks(b).length,floors:adapted.floors,asset:'motoonoff-ii57-adapted'});
        if(lowAdapted)this.importedBuildings.push({id:b.id,sections:b.lowPanelAsset!.value.sections,floors:5,asset:'input-render-low-panel-adapted'});
        const generated=fullFrame?constructionFrame(this.scene,b,year,batches,mats.trim):adapted?importedPanel(this.scene,b,adapted,mats.roof,finish.wallColor,this.buildingGeometry):lowAdapted?importedLowPanel(this.scene,b,lowAdapted,finish.wallColor,this.buildingGeometry):footprintMesh(this.scene,b,facade,mats.roof,height,appearance?.blankEdges,modelYear,{panes:pane,still});
        buildingBase=generated.base;
        this.meshes.push(...generated.meshes);this.buildingMeshes.set(b.id,generated.walls);
        for(const wall of generated.walls)this.originalMaterials.set(wall,wall.material as StandardMaterial);
        if(stage!=='construction'){
          details(this.scene,b,generated.base,height,batches,mats,modelYear,this.meshes,!!adapted||!!lowAdapted);
          const pitched=b.pitchedRoof?.value;
          if(pitched&&modelYear>=pitched.from&&!adapted&&!lowAdapted){
            const corners=pitched.corners?pitched.corners.map(i=>b.footprint[i]):b.footprint;
            if(corners.length===4){
              const g=hippedRoofGeometry(corners,generated.base+height,pitched.rise,pitched.overhang),roof=new Mesh('pitched-roof-'+b.id,this.scene),vd=new VertexData(),normals:number[]=[];
              VertexData.ComputeNormals(g.positions,g.indices,normals);vd.positions=g.positions;vd.indices=g.indices;vd.normals=normals;vd.uvs=g.uvs;vd.applyToMesh(roof);
              roof.material=(this.scene.getMaterialByName('pitched-roof-'+pitched.color) as StandardMaterial|null)??noiseMaterial(this.scene,'pitched-roof-'+pitched.color,pitched.color,2);
              roof.isPickable=false;roof.receiveShadows=true;roof.freezeWorldMatrix();this.meshes.push(roof);
            }
          }
          const tower=towerDetailAt(b,modelYear);
          if(!adapted&&!lowAdapted&&tower?.basis&&tower.loggias)this.authoredTowers.push({id:b.id,basis:tower.basis,floors:b.floors.value,loggiaEdges:[...tower.loggias.edges],bays:tower.loggias.bays});
        }
      }
      const collisionHeight=stage!=='construction'&&b.civic?.value.lowerHeight?Math.max(height,b.height.value):height;
      const bottom=Math.min(...b.footprint.map(p=>terrainHeight(...p)))-.4;
      const volumes=stage!=='construction'?civicVolumeColliders(b,buildingBase,bottom,height,modelYear):undefined;
      // A through-passage splits the footprint collider in two around its strip.
      this.collision.colliders.push(...(volumes??passageColliders(b,collisionFootprint(b,modelYear)).map((polygon,k)=>({id:k?b.id+'-'+k:b.id,polygon,bottom,top:fullFrame?buildingBase+height:Math.max(...b.footprint.map(p=>terrainHeight(...p)))+collisionHeight+2}))));
      for(const [i,entry] of (b.entrances?.value??[]).entries()){const wall=serviceWall(b,entry,modelYear);if(wall)this.collision.colliders.push({id:b.id+'-service-wall-'+i,...wall});
        if(stage!=='construction')for(const [k,solid] of entranceColliders(b,entry,modelYear).entries())this.collision.colliders.push({id:b.id+'-entry-solid-'+i+'-'+k,...solid});}
      if(stage!=='construction')this.collision.colliders.push(...towerColliders(b,modelYear));
      // Authored house/yard: shared geometry, finishes from the displayed year.
      const site=stage!=='construction'?renderSiteModel(this.scene,b,year,this.meshes,sites.get(b.id)):undefined;
      if(site){this.surfaces.push(...site.surfaces);this.collision.colliders.push(...site.colliders);}
      const era=renderEraModel(this.scene,b,year,still,stage==='construction');
      if(era){this.surfaces.push(...era.surfaces);this.collision.colliders.push(...era.colliders);}
      if(++built%24===0){send();yield {value:.67+.15*built/this.buildings.length,message:`Строим дома… ${built} из ${this.buildings.length}`};}
    }
    still.finish();
    for(const [id,walls] of cottages.finish()){
      this.buildingMeshes.set(id,walls);
      for(const wall of walls)this.originalMaterials.set(wall,wall.material as StandardMaterial);
    }
    for(const court of courtsAt(this.data,year))hockeyCourt(court.points,batches,mats,this.collision,court.style,court.boardHeight);
    for(const stop of stopsAt(this.data,year))busShelter(stop,batches,mats,this.collision);
    for(const landmark of landmarksAt(this.data,year)){
      const footing=landmark.kind==='globe-lamp'?this.groundAt(...landmark.position):undefined;
      renderLandmark(this.scene,landmark,batches,mats,this.collision,this.meshes,footing);
      renderPlayObject(this.scene,landmark,batches,this.collision,year);
    }
    this.surfaces.push(...renderWater(this.scene,waterAt(this.data,year),year,batches,this.collision,this.meshes));
    renderTrafficLights(this.scene,trafficLightsAt(this.data,year),batches,this.collision);
    renderPowerLines(this.scene,powerLinesAt(this.data,year),year,this.collision,this.meshes);
    for(const hedge of hedgesAt(this.data,year))renderHedge(this.scene,hedge,batches,this.collision);
    for(const sport of sportsAt(this.data,year))sportsDetails(sport,batches,mats);
    renderFences(this.scene,fencesAt(this.data,year),batches,this.collision,this.meshes);
    this.entranceIndex=new SpatialIndex();
    for(const building of this.buildings)for(const entry of building.entrances?.value??[]){
      const d=entranceDesign(building,entry,BUILDING_MODEL_YEAR),r=Math.max(12,d.width+(d.sideRamp?.length??0),d.landingDepth+(d.straightRamp?.length??d.steps*d.tread),d.returnRamp?.outerEnd??0,d.returnRamp?.innerEnd??0)+2;
      this.entranceIndex.add({building,entry},[entry.position[0]-r,entry.position[1]-r,entry.position[0]+r,entry.position[1]+r]);
    }
    this.groundIndex=new GroundIndex(this.surfaces);
    yield {value:.84,message:'Добавляем деревья и сады…'};
    const trees=vegetation(this.data,this.buildings,year,settings.vegetation,batches,mats,this.collision,(x,z)=>this.groundAt(x,z),[...sites.values()].flatMap(s=>s.surfaces).concat(boulevard.layers.flatMap(l=>l.quads)));
    this.treeCounts={forest:trees.filter(t=>t.id.startsWith('tree-')).length,observed:trees.filter(t=>!t.id.startsWith('tree-')).length};
    yield {value:.94,message:'Расставляем фонари и автомобили…'};
    streetFurniture(this.data,year,batches,mats,this.collision,!this.vehicleAssets,(x,z)=>this.groundAt(x,z));
    const lighting=streetLights(this.scene,this.data,year,this.collision,(x,z)=>this.groundAt(x,z),mats.lampFrame,mats.light,this.meshes);
    this.lightSources=lighting.sources;this.lamps=lighting.lamps;
    this.lampCount=this.lamps.length+landmarksAt(this.data,year).filter(l=>l.kind==='globe-lamp').length;
    this.fleetPlacements=this.vehicleAssets?fleetLayout(this.data,this.buildings,year,this.collision.colliders):[];
    this.fleetStats=renderVehicles(this.scene,this.fleetPlacements,this.vehicleAssets,this.meshes,this.collision,(x,z)=>this.heightAt(x,z)-.005);
    renderRoadMarkings(this.data,year,mats.markings,(x,z)=>this.groundAt(x,z),this.meshes);
    batches.finish();releaseArrays(this.meshes);
    this.materials=this.scene.materials.filter(m=>!materialStart.has(m)) as StandardMaterial[];
    this.setResearch(this.research);
    this.switchMs=performance.now()-start;
    yield {value:1,message:'Город готов'};
  }
  setResearch(on:boolean) {
    this.research=on;
    for(const b of this.buildings) {
      const meshes=this.buildingMeshes.get(b.id);if(!meshes)continue;
      if(on) {
        const confidence=b.completed.confidence;
        if(!this.researchMaterials.has(confidence)) {
          const m=material(this.scene,'research-'+confidence,confidenceColors[confidence]);m.alpha=.92;m.backFaceCulling=false;
          this.researchMaterials.set(confidence,m);this.materials.push(m);
        }
        for(const mesh of meshes)mesh.material=this.researchMaterials.get(confidence)!;
      } else for(const mesh of meshes)mesh.material=this.originalMaterials.get(mesh)!;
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
  groundAt(x:number,z:number,approachY?:number){
    let surface=this.pavement?.height(x,z)??-Infinity;
    for(const s of this.groundIndex?.at(x,z)??this.surfaces) {
      // The overhead bridge is walkable from its stair, with a separate
      // passage below. Ordinary road/curb/entrance grounding is unchanged.
      if(s.minimumApproachHeight!==undefined&&(approachY??-Infinity)<s.minimumApproachHeight)continue;
      const h=stripHeight(s,x,z);if(h!==null)surface=Math.max(surface,h);
    }
    // Grass was cut out under these surfaces. Its former coarse triangle can
    // no longer lift the character above the road at a DEM diagonal crossing.
    return Number.isFinite(surface)?surface:this.soil(x,z);
  }
  heightAt(x:number,z:number,approachY?:number){
    let ground=this.groundAt(x,z,approachY)+.005;
    for(const {building:b,entry} of this.entranceIndex.query([x,z,x,z])) {
      const height=entranceSurface(b,entry,x,z,BUILDING_MODEL_YEAR);if(height!==null)ground=Math.max(ground,height+.005);
    }
    return ground;
  }
  get coverage(){return {roads:roadsAt(this.data,this.year).length,footways:roadsAt(this.data,this.year).filter(r=>['footway','path','cycleway','pedestrian'].includes(r.kind)).length,forests:landAt(this.data,this.year).filter(l=>['forest','wood'].includes(l.kind)).length};}
  buildingDiagnostics(id:string){
    let shapeHash=2166136261;
    const meshes=this.buildingMeshes.get(id)??[];
    for(const mesh of meshes)for(const value of [...mesh.getVerticesData('position')??[],...mesh.getIndices()??[]])shapeHash=Math.imul(shapeHash^Math.round(value*10000),16777619)>>>0;
    return {shapeHash,meshes:meshes.length,materials:[...new Set(meshes.map(m=>m.material?.name))]};
  }
  shadowMeshes():AbstractMesh[]{return this.meshes.filter(m=>!m.isBlocked&&m.getTotalVertices()>0&&!m.name.includes('network')&&!m.name.startsWith('street-light-')&&!m.name.startsWith('dem-relief')&&!m.name.includes('-wall-facade-')&&!m.name.includes('-wall-panel-window-pane')&&!m.name.startsWith('stop-glass-')&&!m.name.startsWith('civic-glazing')&&!m.name.endsWith('-wire')&&!m.name.startsWith('leaves-')&&!m.name.startsWith('civic-window')&&(!m.name.startsWith('panel-')||m.name.startsWith('panel-balcony-slabs')||m.name.startsWith('panel-balcony-cheeks')||m.name.startsWith('panel-balcony-parapets')));}
  private disposeGeometry(){
    for(const mesh of this.meshes)mesh.dispose(false,false);
    for(const mat of this.materials)mat.dispose(false,true);
    this.meshes=[];this.materials=[];this.importedBuildings=[];this.authoredTowers=[];this.buildingMeshes.clear();this.originalMaterials.clear();this.researchMaterials.clear();
  }
  dispose(){this.disposeGeometry();this.buildingGeometry.clear();this.prepared=undefined;this.pavement=undefined;this.groundIndex=undefined;this.surfaces=[];}
}
