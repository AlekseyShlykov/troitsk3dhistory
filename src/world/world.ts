import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CollisionWorld } from '../player/collision';
import { entranceBrick, facadeMaterial, groundMaterial, leafSpray, loggiaCladding, material, noiseMaterial } from '../environment/materials';
import { Batches } from '../environment/batch';
import { makeTerrain, surfaceMesh, streetFurniture, vegetation } from '../environment/generator';
import {crossSection,isPedestrian,isUnpaved,stripQuads,stripHeight,type GroundStrip} from '../environment/surfaces';
import { church, details, footprintMesh } from '../buildings/generator';
import { center, hash, terrainHeight } from './math';
import { snapshot, stageAt } from '../timeline/snapshot';
import type { Building, Confidence, Settings, WorldData, Year } from './types';
import { confidenceColors } from './confidence';
import { roadsAt, landAt } from '../timeline/environment';
import {courtsAt,courtSurface,courtRamp,hockeyCourt} from '../environment/courts';
import { buildingProfile } from '../buildings/profile';
import { entranceSurface } from '../buildings/entrance';

export class World {
  readonly collision=new CollisionWorld();
  meshes:Mesh[]=[];buildings:Building[]=[];year:Year=1985;switchMs=0;
  private materials:StandardMaterial[]=[];
  private buildingMeshes=new Map<string,Mesh>();
  private originalMaterials=new Map<string,StandardMaterial>();
  private researchMaterials=new Map<Confidence,StandardMaterial>();
  private surfaces:GroundStrip[]=[];
  research=false;
  constructor(readonly scene:Scene,readonly data:WorldData) {this.collision.bounds=data.meta.bounds;}
  generate(year:Year,settings:Settings) {
    const start=performance.now();
    this.disposeGeometry();this.year=year;this.collision.colliders=[];
    const materialStart=new Set(this.scene.materials);
    const mats:Record<string,StandardMaterial>={
      grass:noiseMaterial(this.scene,'summer-grass','#727c50',180),
      asphalt:year===2025?groundMaterial(this.scene,'asphalt'):noiseMaterial(this.scene,'worn-asphalt',year===2005?'#626661':'#50595a',1),
      path:noiseMaterial(this.scene,'gravel-footpath','#aaa18a',1),
      sidewalk:noiseMaterial(this.scene,'sidewalk','#aaa99b',1),
      paving:groundMaterial(this.scene,'paving'),cycleway:groundMaterial(this.scene,'cycleway'),
      curb:groundMaterial(this.scene,'curb'),trim:material(this.scene,'concrete-trim','#ceccbe'),
      plinth:material(this.scene,'foundation','#8d8d7d'),roof:noiseMaterial(this.scene,'roof','#71776f',3),
      rail:year===2025?loggiaCladding(this.scene):material(this.scene,'balcony-rail','#b1afa0'),balconyGlass:material(this.scene,'balcony-glass','#718080'),
      door:material(this.scene,'entrance-door',year===1985?'#49645b':'#4f625c'),
      rinkBlue:material(this.scene,'rink-blue','#3678b9'),entryGray:material(this.scene,'entry-gray-metal','#929c9f'),entryWall:material(this.scene,'entry-white-surround','#dedfda'),
      entryBrick:entranceBrick(this.scene),
      utilityWhite:noiseMaterial(this.scene,'utility-white-brick','#d0d1c8',1),bin:material(this.scene,'green-wheelie-bin','#3d6b43'),
      bark:noiseMaterial(this.scene,'rough-bark','#645b46',1),birch:noiseMaterial(this.scene,'birch-bark','#c7c9b6',1),
      leaf0:noiseMaterial(this.scene,'leaf-ash','#657647',1,4),leaf1:noiseMaterial(this.scene,'leaf-linden','#75804d',1,7),leaf2:noiseMaterial(this.scene,'leaf-birch','#83905b',1,12),
      spray0:leafSpray(this.scene,0),spray1:leafSpray(this.scene,1),spray2:leafSpray(this.scene,2),
      metal:material(this.scene,'street-metal','#626b63'),light:material(this.scene,'lamp-diffuser','#d7d7b9'),
      wood:noiseMaterial(this.scene,'bench-timber','#877357',1),oxide:material(this.scene,'soviet-paint','#8d6151'),play:material(this.scene,'playground-paint','#638c86'),
      car0:material(this.scene,'car-cream','#bfb8a2'),car1:material(this.scene,'car-blue','#708283'),car2:material(this.scene,'car-charcoal','#777c76'),
      carGlass:material(this.scene,'car-windows','#516267'),rubber:material(this.scene,'rubber','#3b403a'),church:material(this.scene,'church-plaster','#dedcc8'),markings:material(this.scene,'road-marking','#d3d0b8')
    };
    mats.balconyGlass.specularColor.set(.15,.17,.17);
    this.meshes.push(makeTerrain(this.scene,this.data.meta.bounds,mats.grass));
    const roadGroups=new Map<StandardMaterial,Mesh[]>();
    const addRoad=(m:Mesh,mat:StandardMaterial)=>{if(!roadGroups.has(mat))roadGroups.set(mat,[]);roadGroups.get(mat)!.push(m);};
    this.surfaces=[];
    for(const r of roadsAt(this.data,year)) {
      if(this.data.environment?.removed_ids.includes(r.id))continue;
      if(r.points.length<2)continue;
      const section=crossSection(r),quads=stripQuads(r.points,r.width,section.lift);
      this.surfaces.push(...quads);
      const mat=isUnpaved(r)?mats.path:r.surface==='paving_stones'?mats.paving:r.kind==='cycleway'?mats.cycleway:isPedestrian(r)?mats.sidewalk:mats.asphalt;
      addRoad(surfaceMesh(this.scene,r.id,quads,mat,section.lift>.08),mat);
      for(const side of section.kerbSides??[]) {
        const curb=stripQuads(r.points,section.kerbWidth,section.kerbLift,(side==='left'?1:-1)*(r.width/2+section.kerbWidth/2));
        this.surfaces.push(...curb);addRoad(surfaceMesh(this.scene,r.id+'-curb-'+side,curb,mats.curb,true),mats.curb);
      }
      // Sidewalks are separate, dated OSM ways or manual observations. Never
      // invent a parallel footway on both sides of every vehicular road.
    }
    for(const court of courtsAt(this.data,year)){const q=courtSurface(court.points),ramp=courtRamp(court.points);this.surfaces.push(q,ramp);addRoad(surfaceMesh(this.scene,court.id,[q],mats.asphalt,true),mats.asphalt);addRoad(surfaceMesh(this.scene,court.id+'-approach',[ramp],mats.asphalt,true),mats.asphalt);}
    for(const [mat,meshes] of roadGroups) {
      const merged=Mesh.MergeMeshes(meshes,true,true,undefined,false,true);
      if(merged){merged.name=mat.name+'-network';merged.isPickable=false;merged.receiveShadows=true;merged.freezeWorldMatrix();this.meshes.push(merged);}
    }
    const batches=new Batches(this.scene,this.meshes),facades=new Map<string,StandardMaterial>();
    this.buildings=snapshot(this.data,year);
    for(const b of this.buildings) {
      const c=center(b.footprint),stage=stageAt(b,year);
      const appearance=b.appearance&&year>=b.appearance.value.from?b.appearance.value:undefined;
      const tint=appearance?.facadeColor??b.architecture?.value.facadeColor;
      const key=b.facade.value+'-'+hash(b.id)%3+'-'+(b.lowRise?.value.wallColor??tint??'');
      if(!facades.has(key))facades.set(key,b.lowRise?material(this.scene,key,b.lowRise.value.wallColor):facadeMaterial(this.scene,year,b.facade.value,hash(b.id)%3,tint));
      let height=buildingProfile(b).bodyHeight;
      if(b.lowRise)height-=b.lowRise.value.roofHeight;
      if(stage==='construction')height=Math.max(2,height*.35);
      if(b.kind==='church') {
        church(this.scene,b,mats.church,mats.roof,this.meshes);height=b.height.value;
      } else {
        const generated=footprintMesh(this.scene,b,facades.get(key)!,mats.roof,height,appearance?.blankEdges);
        this.meshes.push(...generated.meshes);this.buildingMeshes.set(b.id,generated.meshes[0]);
        this.originalMaterials.set(b.id,facades.get(key)!);
        details(this.scene,b,generated.base,height,batches,mats,year,this.meshes);
      }
      this.collision.colliders.push({id:b.id,polygon:b.footprint,bottom:Math.min(...b.footprint.map(p=>terrainHeight(...p)))-.4,top:Math.max(...b.footprint.map(p=>terrainHeight(...p)))+height+2});
    }
    for(const court of courtsAt(this.data,year))hockeyCourt(court.points,batches,mats,this.collision);
    vegetation(this.data,this.buildings,year,settings.vegetation,batches,mats,this.collision);
    streetFurniture(this.data,year,batches,mats,this.collision);
    batches.finish();
    this.materials=this.scene.materials.filter(m=>!materialStart.has(m)) as StandardMaterial[];
    this.setResearch(this.research);
    this.switchMs=performance.now()-start;
  }
  setResearch(on:boolean) {
    this.research=on;
    for(const b of this.buildings) {
      const mesh=this.buildingMeshes.get(b.id);if(!mesh)continue;
      if(on) {
        const confidence=b.completed.confidence;
        if(!this.researchMaterials.has(confidence)) {
          const m=material(this.scene,'research-'+confidence,confidenceColors[confidence]);m.alpha=.92;m.backFaceCulling=false;
          this.researchMaterials.set(confidence,m);this.materials.push(m);
        }
        mesh.material=this.researchMaterials.get(confidence)!;
      } else mesh.material=this.originalMaterials.get(b.id)!;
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
  heightAt(x:number,z:number){
    let ground=terrainHeight(x,z)+.005;
    for(const s of this.surfaces) {
      const h=stripHeight(s,x,z);if(h!==null)ground=Math.max(ground,h+.005);
    }
    for(const b of this.buildings)for(const entry of b.entrances?.value??[]) {
      const height=entranceSurface(b,entry,x,z);if(height!==null)ground=Math.max(ground,height+.005);
    }
    return ground;
  }
  get coverage(){return {roads:roadsAt(this.data,this.year).length,footways:roadsAt(this.data,this.year).filter(r=>['footway','path','cycleway','pedestrian'].includes(r.kind)).length,forests:landAt(this.data,this.year).filter(l=>['forest','wood'].includes(l.kind)).length};}
  shadowMeshes():AbstractMesh[]{return this.meshes.filter(m=>!m.name.includes('network')&&m.name!=='dem-relief');}
  private disposeGeometry(){
    for(const mesh of this.meshes)mesh.dispose(false,false);
    for(const mat of this.materials)mat.dispose(false,true);
    this.meshes=[];this.materials=[];this.buildingMeshes.clear();this.originalMaterials.clear();this.researchMaterials.clear();
  }
  dispose(){this.disposeGeometry();}
}
