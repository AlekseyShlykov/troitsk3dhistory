import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CollisionWorld } from '../player/collision';
import { entranceBrick, facadeMaterial, leafSpray, material, noiseMaterial } from '../environment/materials';
import { Batches } from '../environment/batch';
import { makeTerrain, ribbon, streetFurniture, vegetation } from '../environment/generator';
import { church, details, footprintMesh } from '../buildings/generator';
import { center, hash, nearestOnSegment, terrainHeight } from './math';
import { snapshot, stageAt } from '../timeline/snapshot';
import type { Building, Confidence, Settings, WorldData, Year } from './types';
import { confidenceColors } from './confidence';
import { roadsAt, landAt } from '../timeline/environment';
import { buildingProfile } from '../buildings/profile';
import { entranceSurface } from '../buildings/entrance';

export class World {
  readonly collision=new CollisionWorld();
  meshes:Mesh[]=[];buildings:Building[]=[];year:Year=1985;switchMs=0;
  private materials:StandardMaterial[]=[];
  private buildingMeshes=new Map<string,Mesh>();
  private originalMaterials=new Map<string,StandardMaterial>();
  private researchMaterials=new Map<Confidence,StandardMaterial>();
  private surfaces:{a:[number,number];b:[number,number];halfWidth:number;sidewalk:boolean;bounds:number[]}[]=[];
  research=false;
  constructor(readonly scene:Scene,readonly data:WorldData) {this.collision.bounds=data.meta.bounds;}
  generate(year:Year,settings:Settings) {
    const start=performance.now();
    this.disposeGeometry();this.year=year;this.collision.colliders=[];
    const materialStart=new Set(this.scene.materials);
    const mats:Record<string,StandardMaterial>={
      grass:noiseMaterial(this.scene,'summer-grass','#727c50',180),
      asphalt:noiseMaterial(this.scene,'worn-asphalt',year===2005?'#777972':'#777b77',1),
      path:noiseMaterial(this.scene,'gravel-footpath','#aaa18a',1),
      sidewalk:noiseMaterial(this.scene,'sidewalk','#b6b6a7',1),
      curb:material(this.scene,'curb','#a4a79c'),trim:material(this.scene,'concrete-trim','#ceccbe'),
      plinth:material(this.scene,'foundation','#8d8d7d'),roof:noiseMaterial(this.scene,'roof','#71776f',3),
      rail:material(this.scene,'balcony-rail','#b1afa0'),balconyGlass:material(this.scene,'balcony-glass','#718080'),
      door:material(this.scene,'entrance-door',year===1985?'#49645b':'#4f625c'),
      entryGray:material(this.scene,'entry-gray-metal','#929c9f'),entryWall:material(this.scene,'entry-white-surround','#dedfda'),
      entryBrick:entranceBrick(this.scene),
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
      const foot=['footway','path','cycleway','pedestrian'].includes(r.kind);
      for(let i=0;i<r.points.length-1;i++) {
        const a=r.points[i],b=r.points[i+1],margin=r.width/2+2.5;
        this.surfaces.push({a,b,halfWidth:r.width/2,sidewalk:false,bounds:[Math.min(a[0],b[0])-margin,Math.min(a[1],b[1])-margin,Math.max(a[0],b[0])+margin,Math.max(a[1],b[1])+margin]});
      }
      const mat=foot?(r.surface==='unpaved'||r.kind==='path'?mats.path:mats.sidewalk):mats.asphalt;
      addRoad(ribbon(this.scene,r.id,r.points,r.width,mat,.045),mat);
      // Sidewalks are separate, dated OSM ways or manual observations. Never
      // invent a parallel footway on both sides of every vehicular road.
    }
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
    let lift=0;
    for(const s of this.surfaces) {
      if(x<s.bounds[0]||z<s.bounds[1]||x>s.bounds[2]||z>s.bounds[3])continue;
      const p=nearestOnSegment([x,z],s.a,s.b),distance=Math.hypot(x-p[0],z-p[1]);
      if(distance<=s.halfWidth)lift=Math.max(lift,.045);
      if(s.sidewalk&&distance>=s.halfWidth+.13&&distance<=s.halfWidth+.31)lift=Math.max(lift,.13);
      if(s.sidewalk&&distance>=s.halfWidth+.3&&distance<=s.halfWidth+2.3)lift=Math.max(lift,.115);
    }
    let ground=terrainHeight(x,z)+lift+.005;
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
