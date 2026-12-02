import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Building,Year} from '../world/types';
import {buildingDatum,buildingProfile} from './profile';
import {wallMaterial,panelWindowMaterial} from '../environment/materials';

/** Prepared derivatives retain their source attribution; original GLB is kept
 * separately. Coordinates here describe the source shell, not a city survey. */
export interface PanelAsset {
  schemaVersion:1;sections:3|5;floors:12;
  core:{xMin:number;xMax:number;zMin:number;zMax:number};frontZ:number;
  floorPitch:number;plinth:number;bodyHeight:number;totalHeight:number;
  doors:{normalizedX:number;x:number}[];
  parts:{material:number;positions:number[];normals:number[];indices:number[];uvs?:number[];receiveShadows?:boolean}[];
}
export type PanelAssets=Partial<Record<3|5,PanelAsset>>;

export async function loadImportedPanels():Promise<PanelAssets>{
  const result:PanelAssets={};
  await Promise.all(([3,5] as const).map(async sections=>{
    try{
      const response=await fetch(`${import.meta.env.BASE_URL}assets/buildings/ii57/ii57-${sections}sections-12floors.json`);
      if(!response.ok)throw new Error(`HTTP ${response.status}`);
      const asset:PanelAsset=await response.json();
      if(asset.schemaVersion!==1||asset.sections!==sections||asset.floors!==12||!asset.parts?.find(p=>p.material===1)?.uvs||asset.doors.length!==sections)throw new Error('Invalid prepared II-57 asset');
      result[sections]=asset;
    }catch(error){
      // Optional model failure must not prevent a walk. The existing facade,
      // authored entrances and collision remain a complete procedural fallback.
      console.warn(`II-57 ${sections}-section asset unavailable; using procedural model.`,error);
    }
  }));
  return result;
}

export function panelAssetFor(b:Building,year:Year,assets:PanelAssets){
  const binding=b.modelAsset?.value;
  if(!binding||year<binding.from||binding.id!=='motoonoff-ii57'||b.floors.value!==12||b.footprint.length!==4)return;
  const face=b.panelDetail?.value.facades.find(f=>f.side==='entrance');
  return face?.sections===binding.sections?assets[binding.sections]:undefined;
}

/** Match source stair bays to existing address-specific door coordinates while
 * preserving both gables. This is an inferred fit, not measured dimensions. */
function horizontalKnots(b:Building,asset:PanelAsset){
  const face=b.panelDetail!.value.facades.find(f=>f.side==='entrance')!;
  return [[0,0],...asset.doors.map((door,i)=>[door.normalizedX,face.stairFractions![i]]),[1,1]];
}
function interpolate(value:number,knots:number[][]){
  const i=Math.max(0,Math.min(knots.length-2,knots.findIndex((k,i)=>i>0&&value<=k[0])-1));
  // Extrapolate projecting roof edges with their adjoining section.
  const j=value>knots.at(-1)![0]?knots.length-2:i,[a,b]=[knots[j],knots[j+1]];
  return a[1]+(value-a[0])/(b[0]-a[0])*(b[1]-a[1]);
}

export function panelPlacement(b:Building,asset:PanelAsset){
  const edge=b.panelDetail!.value.facades.find(f=>f.side==='entrance')!.edge,points=b.footprint;
  const a=points[edge],p=points[(edge+1)%4],q=points[(edge+3)%4],r=points[(edge+2)%4];
  const profile=buildingProfile(b),{base}=buildingDatum(b),knots=horizontalKnots(b,asset);
  const vertical=[[0,0],[asset.plinth,profile.levels[0]],[asset.plinth+asset.floorPitch*12,profile.levels[12]],[asset.bodyHeight,profile.bodyHeight],[asset.totalHeight,profile.totalHeight]];
  return (x:number,y:number,z:number)=>{
    const u=interpolate((x-asset.core.xMin)/(asset.core.xMax-asset.core.xMin),knots);
    const far=asset.frontZ===asset.core.zMax?asset.core.zMin:asset.core.zMax,t=(z-asset.frontZ)/(far-asset.frontZ);
    return [((1-u)*a[0]+u*p[0])*(1-t)+((1-u)*q[0]+u*r[0])*t,
      base+interpolate(y,vertical),((1-u)*a[1]+u*p[1])*(1-t)+((1-u)*q[1]+u*r[1])*t];
  };
}

export function panelGeometry(b:Building,asset:PanelAsset,part:PanelAsset['parts'][number]){
  const place=panelPlacement(b,asset),positions:number[]=[],normals:number[]=[],uvs:number[]=[];
  for(let i=0;i<part.positions.length;i+=3){
    const [x,y,z]=part.positions.slice(i,i+3);positions.push(...place(x,y,z));
    if(!part.uvs){const n=part.normals.slice(i,i+3);uvs.push((Math.abs(n[0])>.6?z:x)/2.8,y/2.8);}
  }
  // The prepared glTF geometry has right-handed winding. Babylon computes
  // normals with left-handed winding; account for the footprint orientation
  // as well, otherwise a whole elevation lights from inside the building.
  const o=place(0,0,0),x=place(1,0,0),z=place(0,0,1);
  const determinant=(x[0]-o[0])*(z[2]-o[2])-(x[2]-o[2])*(z[0]-o[0]);
  const indices=determinant>0?part.indices.map((_,i,a)=>a[i-i%3+2-i%3]):part.indices;
  VertexData.ComputeNormals(positions,indices,normals);
  return {positions,normals,indices,uvs:part.uvs??uvs};
}

/** Close the below-ground skirt on sloping sites; the source shell begins at
 * its flat zero datum and otherwise floats above the lower terrain corners. */
export function panelFoundation(b:Building,asset:PanelAsset):PanelAsset['parts'][number]{
  const {base,bottom}=buildingDatum(b),profile=buildingProfile(b),low=(bottom-base)*asset.plinth/profile.levels[0];
  const c=asset.core,corners=[[c.xMin,c.zMax],[c.xMax,c.zMax],[c.xMax,c.zMin],[c.xMin,c.zMin]],positions:number[]=[],normals:number[]=[],indices:number[]=[];
  for(let i=0;i<4;i++){
    const a=corners[i],p=corners[(i+1)%4],start=positions.length/3,dx=p[0]-a[0],dz=p[1]-a[1],len=Math.hypot(dx,dz);
    positions.push(a[0],low,a[1],p[0],low,p[1],p[0],0,p[1],a[0],0,a[1]);
    for(let j=0;j<4;j++)normals.push(-dz/len,0,dx/len);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  return {material:0,positions,normals,indices};
}

/** Thin projecting parapets must cast shadows without unstable self-shadow
 * comparisons. Keep the primary walls receiving tree/building shadows. */
export function panelShadowParts(asset:PanelAsset){
  return asset.parts.flatMap(part=>{
    if(part.material!==0)return [part];
    const shell:number[]=[],balconies:number[]=[];
    for(let i=0;i<part.indices.length;i+=3){
      const triangle=part.indices.slice(i,i+3);
      const projecting=triangle.some(j=>part.positions[j*3+2]>asset.core.zMax+.03||part.positions[j*3+2]<asset.core.zMin-.03);
      (projecting?balconies:shell).push(...triangle);
    }
    return [{...part,indices:shell},{...part,indices:balconies,receiveShadows:false}].filter(p=>p.indices.length);
  });
}

export function importedPanel(scene:Scene,b:Building,asset:PanelAsset,roof:StandardMaterial){
  const meshes:Mesh[]=[],walls:Mesh[]=[];
  const concrete=scene.getMaterialByName('imported-ii57-concrete') as StandardMaterial|null??wallMaterial(scene,'panel-concrete','#e0e3db');
  concrete.name='imported-ii57-concrete';concrete.backFaceCulling=false;
  const glass=scene.getMaterialByName('imported-ii57-window') as StandardMaterial|null??panelWindowMaterial(scene);
  glass.name='imported-ii57-window';
  for(const [partIndex,part] of [...panelShadowParts(asset),panelFoundation(b,asset)].entries()){
    const geometry=panelGeometry(b,asset,part);
    const mesh=new Mesh(`${b.id}-imported-ii57-${partIndex}`,scene),data=new VertexData();
    Object.assign(data,geometry);data.applyToMesh(mesh);
    mesh.material=part.material===2?roof:part.material===1?glass:concrete;
    mesh.material.backFaceCulling=false;mesh.receiveShadows=part.material!==1&&part.receiveShadows!==false;
    mesh.metadata={buildingId:b.id,asset:'motoonoff-ii57-adapted',sections:asset.sections,floors:asset.floors};
    mesh.freezeWorldMatrix();meshes.push(mesh);if(part.material!==2)walls.push(mesh);
  }
  return {meshes,walls,...buildingDatum(b),height:buildingProfile(b).bodyHeight};
}
