import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CollisionWorld } from '../player/collision';
import { entranceBrick, facadeMaterial, groundMaterial, grassMaterial,leafSpray, loggiaCladding, material, noiseMaterial,wallMaterial,plazaMaterial,panelBalconyGlazing } from '../environment/materials';
import { Batches } from '../environment/batch';
import { makeTerrain, surfaceMesh, streetFurniture, vegetation } from '../environment/generator';
import {crossSection,isPedestrian,isUnpaved,stripQuads,stripHeight,type GroundStrip} from '../environment/surfaces';
import { church, details, footprintMesh } from '../buildings/generator';
import { center, hash, terrainHeight } from './math';
import { installTerrainCuts } from './elevation';
import { terrainCutsAt } from '../timeline/environment';
import { stageAt } from '../timeline/snapshot';
import {BUILDING_MODEL_YEAR,buildingModelsAt,buildingFinishAt} from '../buildings/presentation';
import {BuildingGeometryCache} from '../buildings/geometry-cache';
import type { Building, Confidence, Settings, WorldData, Year } from './types';
import { DEFAULT_YEAR } from './types';
import { confidenceColors } from './confidence';
import { roadsAt, landAt } from '../timeline/environment';
import {courtsAt,courtSurface,courtRamp,courtApron,hockeyCourt} from '../environment/courts';
import { buildingProfile,collisionFootprint } from '../buildings/profile';
import {civicVolumeColliders} from '../buildings/civic-profile';
import {constructionFrame,frameAt} from '../buildings/construction';
import { entranceColliders,entranceSurface,serviceWall } from '../buildings/entrance';
import { towerColliders,towerDetailAt } from '../buildings/tower';
import { renderSiteModel } from '../buildings/site-model';
import {stopsAt,stopPlatform,busShelter} from '../environment/stops';
import {renderFences} from '../environment/fences';
import {sportsGround,trackGround,sportsDetails} from '../environment/sports';
import {fencesAt,sportsAt} from '../timeline/environment';
import {resolveSurfaces,type SurfaceLayer} from '../environment/surface-layout';
import {spacesAt,spaceGround,landmarksAt,stairGround,renderLandmark,planterGround} from '../environment/public-spaces';
import {importedPanel,panelAssetFor,panelBlocks,type PanelAssets} from '../buildings/imported-panel';
import {importedLowPanel,lowPanelFor,type LowPanelAsset} from '../buildings/imported-low-panel';

export class World {
  readonly collision=new CollisionWorld();
  readonly buildingGeometry=new BuildingGeometryCache();
  meshes:Mesh[]=[];buildings:Building[]=[];year:Year=DEFAULT_YEAR;switchMs=0;
  treeCounts={forest:0,observed:0};
  importedBuildings:{id:string;sections:number;floors:number;asset:string}[]=[];
  authoredTowers:{id:string;basis:string;floors:number;loggiaEdges:number[];bays:number}[]=[];
  private materials:StandardMaterial[]=[];
  private buildingMeshes=new Map<string,Mesh[]>();
  private originalMaterials=new Map<Mesh,StandardMaterial>();
  private researchMaterials=new Map<Confidence,StandardMaterial>();
  private surfaces:GroundStrip[]=[];
  research=false;
  constructor(readonly scene:Scene,readonly data:WorldData,private panelAssets:PanelAssets={},private lowPanelAsset?:LowPanelAsset) {this.collision.bounds=data.meta.bounds;this.collision.areas=data.meta.playableAreas;}
  generate(year:Year,settings:Settings) {
    const start=performance.now();
    this.disposeGeometry();this.year=year;this.collision.colliders=[];
    const materialStart=new Set(this.scene.materials);
    const mats:Record<string,StandardMaterial>={
      grass:grassMaterial(this.scene),
      pitch:noiseMaterial(this.scene,'stadium-turf','#448750',1),track:noiseMaterial(this.scene,'stadium-track','#ac6750',1),
      asphalt:groundMaterial(this.scene,'asphalt'),
      path:noiseMaterial(this.scene,'gravel-footpath','#aaa18a',1),
      sidewalk:groundMaterial(this.scene,'sidewalk'),
      paving:groundMaterial(this.scene,'paving'),cycleway:groundMaterial(this.scene,'cycleway'),
      curb:groundMaterial(this.scene,'curb'),trim:material(this.scene,'concrete-trim','#ceccbe'),
      stopRoof:material(this.scene,'shelter-flat-roof','#c9c9bd'),stopGlass:material(this.scene,'shelter-glass','#b3c2bd'),stopPaper:material(this.scene,'shelter-paper','#dfdfce'),
      plinth:material(this.scene,'foundation','#8d8d7d'),roof:noiseMaterial(this.scene,'roof','#71776f',3),
      rail:loggiaCladding(this.scene),balconyGlass:material(this.scene,'balcony-glass','#718080'),
      panelJoint:material(this.scene,'panel-seam','#989d98'),panelFrame:material(this.scene,'panel-window-frame','#d9deda'),panelGlass:panelBalconyGlazing(this.scene),
      panelTile:wallMaterial(this.scene,'cladding','#a99370'),gasPipe:material(this.scene,'14-gas-pipe','#d7a820'),
      panelWarm:material(this.scene,'panel-occasional-warm-cladding','#aea7a0'),panelGlassWarm:panelBalconyGlazing(this.scene,true),
      door:material(this.scene,'entrance-door','#4f625c'),
      rinkBlue:material(this.scene,'rink-blue','#3678b9'),entryGray:material(this.scene,'entry-gray-metal','#929c9f'),entryWall:material(this.scene,'entry-white-surround','#dedfda'),
      entryBrick:entranceBrick(this.scene),
      utilityWhite:noiseMaterial(this.scene,'utility-white-brick','#d0d1c8',1),bin:material(this.scene,'green-wheelie-bin','#3d6b43'),
      bark:noiseMaterial(this.scene,'rough-bark','#645b46',1),birch:noiseMaterial(this.scene,'birch-bark','#c7c9b6',1),
      leaf0:noiseMaterial(this.scene,'leaf-ash','#657647',1,4),leaf1:noiseMaterial(this.scene,'leaf-linden','#75804d',1,7),leaf2:noiseMaterial(this.scene,'leaf-birch','#83905b',1,12),
      spray0:leafSpray(this.scene,0),spray1:leafSpray(this.scene,1),spray2:leafSpray(this.scene,2),
      metal:material(this.scene,'street-metal','#626b63'),light:material(this.scene,'lamp-diffuser','#d7d7b9'),
      wood:noiseMaterial(this.scene,'bench-timber','#877357',1),oxide:material(this.scene,'soviet-paint','#8d6151'),play:material(this.scene,'playground-paint','#638c86'),
      playYellow:material(this.scene,'playground-yellow','#dfc34e'),playRed:material(this.scene,'playground-red','#b54c3d'),
      playBlue:material(this.scene,'playground-blue','#2f78bd'),playTeal:material(this.scene,'playground-teal','#3aa3a6'),playOrange:material(this.scene,'playground-orange','#df7a2c'),
      playGreen:material(this.scene,'playground-fence-green','#2d6e48'),playRubber:noiseMaterial(this.scene,'playground-rubber','#3d4643',2,77),
      water:material(this.scene,'fountain-water','#7aadb2'),
      car0:material(this.scene,'car-cream','#bfb8a2'),car1:material(this.scene,'car-blue','#708283'),car2:material(this.scene,'car-charcoal','#777c76'),
      carGlass:material(this.scene,'car-windows','#516267'),rubber:material(this.scene,'rubber','#3b403a'),church:material(this.scene,'church-plaster','#dedcc8'),markings:material(this.scene,'road-marking','#d3d0b8')
    };
    mats.balconyGlass.specularColor.set(.15,.17,.17);mats.balconyGlass.zOffset=-1;mats.carGlass.zOffset=-1;
    mats.stopGlass.alpha=.22;mats.stopGlass.backFaceCulling=false;mats.stopGlass.specularColor.set(.28,.3,.3);
    // Evidenced local earthworks (e.g. walled drive cuts) must exist before any
    // terrain-following geometry or grounding is generated for this period.
    installTerrainCuts(terrainCutsAt(this.data,year));
    const layers:SurfaceLayer<StandardMaterial>[]=[];
    const layer=(id:string,quads:GroundStrip[],material:StandardMaterial,priority:number,solid=false)=>layers.push({id,quads,material,priority,solid});
    const roadGroups=new Map<StandardMaterial,Mesh[]>();
    const addRoad=(m:Mesh,mat:StandardMaterial)=>{if(!roadGroups.has(mat))roadGroups.set(mat,[]);roadGroups.get(mat)!.push(m);};
    this.surfaces=[];
    for(const r of roadsAt(this.data,year)) {
      if(this.data.environment?.removed_ids.includes(r.id))continue;
      if(r.points.length<2)continue;
      const section=crossSection(r),terminal=section.endLift===undefined?undefined:{endLift:section.endLift,length:section.taperLength??2};
      const quads=stripQuads(r.points,r.width,section.lift,0,terminal);
      const mat=isUnpaved(r)?mats.path:r.surface==='paving_stones'?mats.paving:r.surface==='asphalt'?mats.asphalt:r.kind==='cycleway'?mats.cycleway:isPedestrian(r)?mats.sidewalk:mats.asphalt;
      layer(r.id,quads,mat,section.lift>.08?50:isPedestrian(r)?30:isUnpaved(r)?10:20,section.lift>.08);
      for(const side of section.kerbSides??[]) {
        const curb=stripQuads(r.points,section.kerbWidth,section.kerbLift,(side==='left'?1:-1)*(r.width/2+section.kerbWidth/2),
          section.endLift===undefined?undefined:{endLift:section.endKerbLift??section.endLift,length:section.taperLength??2});
        // A continuous road kerb stops where a raised approach crosses it.
        // Otherwise a narrow concrete ridge blocks the photographed crossing.
        layer(r.id+'-curb-'+side,curb,mats.curb,45,true);
      }
      // Sidewalks are separate, dated OSM ways or manual observations. Never
      // invent a parallel footway on both sides of every vehicular road.
    }
    for(const court of courtsAt(this.data,year)){
      const q=courtSurface(court.points),ramp=courtRamp(court.points),apron=courtApron(court.points),mat=court.style==='wood-low'?mats.path:mats.asphalt;
      layer(court.id,[q],mat,45);layer(court.id+'-approach',[ramp],mat,46);layer(court.id+'-grass-apron',apron,mats.grass,0);
    }
    for(const sport of sportsAt(this.data,year)){
      const q=sportsGround(sport),mat=sport.historic?mats.path:sport.kind==='football'?mats.pitch:mats.play;
      layer(sport.id,[q],mat,45);layer(sport.id+'-track',trackGround(sport),mats.track,44);layer(sport.id+'-graded-edge',courtApron(sport.points),mats.grass,0);
    }
    for(const stop of stopsAt(this.data,year))layer(stop.id+'-platform',stopPlatform(stop),mats.sidewalk,55,true);
    for(const space of spacesAt(this.data,year)){
      const mat=space.style==='asphalt'?mats.asphalt:plazaMaterial(this.scene,space.style);layer(space.id,spaceGround(space),mat,40,true);
    }
    // Raised beds contain earth/grass; paving must not continue through them.
    for(const landmark of landmarksAt(this.data,year))if(landmark.kind==='planter')layer(landmark.id+'-soil',planterGround(landmark),mats.grass,60,true);
    const resolved=resolveSurfaces(layers);
    this.meshes.push(makeTerrain(this.scene,this.data.meta.bounds,mats.grass,resolved.mask));
    for(const item of resolved.layers){this.surfaces.push(...item.quads);if(item.quads.length)addRoad(surfaceMesh(this.scene,item.id,item.quads,item.material,item.solid),item.material);}
    for(const landmark of landmarksAt(this.data,year))this.surfaces.push(...stairGround(landmark));
    for(const [mat,meshes] of roadGroups) {
      const merged=Mesh.MergeMeshes(meshes,true,true,undefined,false,true);
      if(merged){merged.name=mat.name+'-network';merged.isPickable=false;merged.receiveShadows=true;merged.freezeWorldMatrix();this.meshes.push(merged);}
    }
    const batches=new Batches(this.scene,this.meshes),facades=new Map<string,StandardMaterial>();
    this.buildings=buildingModelsAt(this.data,year);
    const modelYear=BUILDING_MODEL_YEAR;
    for(const b of this.buildings) {
      const c=center(b.footprint),stage=stageAt(b,year);
      const appearance=b.appearance&&modelYear>=b.appearance.value.from?b.appearance.value:undefined;
      const finish=buildingFinishAt(b,year),tint=finish.wallColor??appearance?.facadeColor??b.architecture?.value.facadeColor;
      const key=finish.materialYear+'-'+finish.facade+'-'+hash(b.id)%3+'-'+(finish.wallColor??b.lowRise?.value.wallColor??tint??'');
      const adapted=stage==='construction'?undefined:panelAssetFor(b,modelYear,this.panelAssets);
      const lowAdapted=stage==='construction'?undefined:lowPanelFor(b,modelYear,this.lowPanelAsset);
      if(!adapted&&!lowAdapted&&!facades.has(key))facades.set(key,b.lowRise?wallMaterial(this.scene,b.lowRise.value.kind==='shop'?'metal':'paint',finish.wallColor??b.lowRise.value.wallColor):facadeMaterial(this.scene,finish.materialYear,finish.facade,hash(b.id)%3,tint));
      let height=buildingProfile(b).bodyHeight,buildingBase=0;
      if(b.civic?.value.lowerHeight)height=b.civic.value.lowerHeight;
      if(b.lowRise)height-=b.lowRise.value.roofHeight;
      const fullFrame=stage==='construction'&&frameAt(b,year);
      if(stage==='construction'&&!fullFrame)height=Math.max(2,height*.35);
      if(b.kind==='church') {
        church(this.scene,b,mats.church,mats.roof,this.meshes,modelYear);height=b.height.value;
      } else {
        if(adapted)this.importedBuildings.push({id:b.id,sections:adapted.sections*panelBlocks(b).length,floors:adapted.floors,asset:'motoonoff-ii57-adapted'});
        if(lowAdapted)this.importedBuildings.push({id:b.id,sections:b.lowPanelAsset!.value.sections,floors:5,asset:'input-render-low-panel-adapted'});
        const generated=fullFrame?constructionFrame(this.scene,b,year,batches,mats.trim):adapted?importedPanel(this.scene,b,adapted,mats.roof,finish.wallColor,this.buildingGeometry):lowAdapted?importedLowPanel(this.scene,b,lowAdapted,finish.wallColor,this.buildingGeometry):footprintMesh(this.scene,b,facades.get(key)!,mats.roof,height,appearance?.blankEdges,modelYear);
        buildingBase=generated.base;
        this.meshes.push(...generated.meshes);this.buildingMeshes.set(b.id,generated.walls);
        for(const wall of generated.walls)this.originalMaterials.set(wall,wall.material as StandardMaterial);
        if(stage!=='construction'){
          details(this.scene,b,generated.base,height,batches,mats,modelYear,this.meshes,!!adapted||!!lowAdapted);
          const tower=towerDetailAt(b,modelYear);
          if(!adapted&&!lowAdapted&&tower?.basis&&tower.loggias)this.authoredTowers.push({id:b.id,basis:tower.basis,floors:b.floors.value,loggiaEdges:[...tower.loggias.edges],bays:tower.loggias.bays});
        }
      }
      const collisionHeight=stage!=='construction'&&b.civic?.value.lowerHeight?Math.max(height,b.height.value):height;
      const bottom=Math.min(...b.footprint.map(p=>terrainHeight(...p)))-.4;
      const volumes=stage!=='construction'?civicVolumeColliders(b,buildingBase,bottom,height,modelYear):undefined;
      this.collision.colliders.push(...(volumes??[{id:b.id,polygon:collisionFootprint(b,modelYear),bottom,top:fullFrame?buildingBase+height:Math.max(...b.footprint.map(p=>terrainHeight(...p)))+collisionHeight+2}]));
      for(const [i,entry] of (b.entrances?.value??[]).entries()){const wall=serviceWall(b,entry,modelYear);if(wall)this.collision.colliders.push({id:b.id+'-service-wall-'+i,...wall});
        if(stage!=='construction')for(const [k,solid] of entranceColliders(b,entry,modelYear).entries())this.collision.colliders.push({id:b.id+'-entry-solid-'+i+'-'+k,...solid});}
      if(stage!=='construction')this.collision.colliders.push(...towerColliders(b,modelYear));
      // Authored house/yard: shared geometry, finishes from the displayed year.
      const site=stage!=='construction'?renderSiteModel(this.scene,b,year,this.meshes):undefined;
      if(site){this.surfaces.push(...site.surfaces);this.collision.colliders.push(...site.colliders);}
    }
    for(const court of courtsAt(this.data,year))hockeyCourt(court.points,batches,mats,this.collision,court.style,court.boardHeight);
    for(const stop of stopsAt(this.data,year))busShelter(stop,batches,mats,this.collision);
    for(const landmark of landmarksAt(this.data,year))renderLandmark(this.scene,landmark,batches,mats,this.collision,this.meshes);
    for(const sport of sportsAt(this.data,year))sportsDetails(sport,batches,mats);
    renderFences(this.scene,fencesAt(this.data,year),batches,this.collision,this.meshes);
    const trees=vegetation(this.data,this.buildings,year,settings.vegetation,batches,mats,this.collision);
    this.treeCounts={forest:trees.filter(t=>t.id.startsWith('tree-')).length,observed:trees.filter(t=>!t.id.startsWith('tree-')).length};
    streetFurniture(this.data,year,batches,mats,this.collision);
    batches.finish();
    this.materials=this.scene.materials.filter(m=>!materialStart.has(m)) as StandardMaterial[];
    this.setResearch(this.research);
    this.switchMs=performance.now()-start;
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
  heightAt(x:number,z:number,approachY?:number){
    let surface=-Infinity;
    for(const s of this.surfaces) {
      // The overhead bridge is walkable from its stair, with a separate
      // passage below. Ordinary road/curb/entrance grounding is unchanged.
      if(s.minimumApproachHeight!==undefined&&(approachY??-Infinity)<s.minimumApproachHeight)continue;
      const h=stripHeight(s,x,z);if(h!==null)surface=Math.max(surface,h);
    }
    // Grass was cut out under these surfaces. Its former coarse triangle can
    // no longer lift the character above the road at a DEM diagonal crossing.
    let ground=(Number.isFinite(surface)?surface:terrainHeight(x,z))+.005;
    for(const b of this.buildings)for(const entry of b.entrances?.value??[]) {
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
  shadowMeshes():AbstractMesh[]{return this.meshes.filter(m=>!m.name.includes('network')&&m.name!=='dem-relief'&&!m.name.includes('-wall-facade-')&&!m.name.includes('-wall-panel-window-pane')&&!m.name.startsWith('stop-glass-')&&!m.name.startsWith('civic-glazing')&&!m.name.endsWith('-wire')&&!m.name.startsWith('leaves-')&&!m.name.startsWith('civic-window')&&(!m.name.startsWith('panel-')||m.name.startsWith('panel-balcony-slabs')||m.name.startsWith('panel-balcony-cheeks')||m.name.startsWith('panel-balcony-parapets')));}
  private disposeGeometry(){
    for(const mesh of this.meshes)mesh.dispose(false,false);
    for(const mat of this.materials)mat.dispose(false,true);
    this.meshes=[];this.materials=[];this.importedBuildings=[];this.authoredTowers=[];this.buildingMeshes.clear();this.originalMaterials.clear();this.researchMaterials.clear();
  }
  dispose(){this.disposeGeometry();this.buildingGeometry.clear();}
}
