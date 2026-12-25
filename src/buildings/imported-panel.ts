import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Building,Year,PanelModelBlock} from '../world/types';
import earcut from 'earcut';
import {buildingDatum,buildingProfile} from './profile';
import {apartmentWindows} from '../environment/illumination';
import {hash,outwardNormal,seeded} from '../world/math';
import {maker,wallMaterial,panelWindowMaterial} from '../environment/materials';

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
  if(!binding||year<binding.from||year<(b.panelDetail?.value.from??Infinity)||binding.id!=='motoonoff-ii57'||b.floors.value!==12)return;
  const faces=b.panelDetail!.value.facades.filter(f=>f.side==='entrance'),blocks=panelBlocks(b);
  const index=(i:number)=>Number.isInteger(i)&&i>=0&&i<b.footprint.length;
  if(!blocks.length||blocks.length!==faces.length||new Set(blocks.map(p=>p.entranceEdge)).size!==faces.length)return;
  if(blocks.some(block=>{
    const face=faces.find(f=>f.edge===block.entranceEdge),fractions=face?.stairFractions;
    return block.corners.length!==4||!block.corners.every(index)||new Set(block.corners).size!==4||block.corners[0]!==block.entranceEdge||block.corners[1]!==(block.entranceEdge+1)%b.footprint.length||face?.sections!==binding.sections||fractions?.length!==binding.sections||fractions.some((f,i)=>!Number.isFinite(f)||f<=0||f>=1||i>0&&f<=fractions[i-1]);
  })||binding.joins?.some(ring=>ring.length<3||!ring.every(index)))return;
  return assets[binding.sections];
}

/** Explicit block mapping handles offset slabs and redundant OSM vertices
 * without editing footprints, collisions or entrance coordinates. */
export function panelBlocks(b:Building):PanelModelBlock[]{
  const binding=b.modelAsset?.value;if(binding?.blocks)return binding.blocks;
  const face=b.panelDetail?.value.facades.find(f=>f.side==='entrance');
  return b.footprint.length===4&&face?[{entranceEdge:face.edge,corners:[face.edge,(face.edge+1)%4,(face.edge+2)%4,(face.edge+3)%4]}]:[];
}

/** Match source stair bays to existing address-specific door coordinates while
 * preserving both gables. This is an inferred fit, not measured dimensions. */
function horizontalKnots(b:Building,asset:PanelAsset,block:PanelModelBlock){
  const face=b.panelDetail!.value.facades.find(f=>f.side==='entrance'&&f.edge===block.entranceEdge)!;
  return [[0,0],...asset.doors.map((door,i)=>[door.normalizedX,face.stairFractions![i]]),[1,1]];
}
function interpolate(value:number,knots:number[][]){
  const i=Math.max(0,Math.min(knots.length-2,knots.findIndex((k,i)=>i>0&&value<=k[0])-1));
  // Extrapolate projecting roof edges with their adjoining section.
  const j=value>knots.at(-1)![0]?knots.length-2:i,[a,b]=[knots[j],knots[j+1]];
  return a[1]+(value-a[0])/(b[0]-a[0])*(b[1]-a[1]);
}

export function panelPlacement(b:Building,asset:PanelAsset,block=panelBlocks(b)[0]){
  const [a,p,r,q]=block.corners.map(i=>b.footprint[i]);
  const profile=buildingProfile(b),{base}=buildingDatum(b),knots=horizontalKnots(b,asset,block);
  const vertical=[[0,0],[asset.plinth,profile.levels[0]],[asset.plinth+asset.floorPitch*12,profile.levels[12]],[asset.bodyHeight,profile.bodyHeight],[asset.totalHeight,profile.totalHeight]];
  return (x:number,y:number,z:number)=>{
    if(block.trimStart)x=Math.max(asset.core.xMin,x);
    if(block.trimEnd)x=Math.min(asset.core.xMax,x);
    const u=interpolate((x-asset.core.xMin)/(asset.core.xMax-asset.core.xMin),knots);
    const far=asset.frontZ===asset.core.zMax?asset.core.zMin:asset.core.zMax,t=(z-asset.frontZ)/(far-asset.frontZ);
    return [((1-u)*a[0]+u*p[0])*(1-t)+((1-u)*q[0]+u*r[0])*t,
      base+interpolate(y,vertical),((1-u)*a[1]+u*p[1])*(1-t)+((1-u)*q[1]+u*r[1])*t];
  };
}

export function panelGeometry(b:Building,asset:PanelAsset,part:PanelAsset['parts'][number],block=panelBlocks(b)[0]){
  const place=panelPlacement(b,asset,block),positions:number[]=[],normals:number[]=[],uvs:number[]=[];
  for(let i=0;i<part.positions.length;i+=3){
    const [x,y,z]=part.positions.slice(i,i+3);positions.push(...place(x,y,z));
    if(!part.uvs){const n=part.normals.slice(i,i+3);uvs.push((Math.abs(n[0])>.6?z:x)/2.8,y/2.8);}
  }
  // The prepared glTF geometry has right-handed winding. Babylon computes
  // normals with left-handed winding; account for the footprint orientation
  // as well, otherwise a whole elevation lights from inside the building.
  const mx=(asset.core.xMin+asset.core.xMax)/2,mz=(asset.core.zMin+asset.core.zMax)/2;
  const o=place(mx,0,mz),x=place(mx+1,0,mz),z=place(mx,0,mz+1);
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

export function panelJoinGeometry(b:Building,ring:number[]){
  const points=ring.map(j=>b.footprint[j]),{base,bottom}=buildingDatum(b),top=base+buildingProfile(b).bodyHeight;
  const positions:number[]=[],indices:number[]=[],normals:number[]=[],uvs:number[]=[];
  for(let j=0;j<points.length;j++){
    const a=points[j],p=points[(j+1)%points.length],n=positions.length/3;
    positions.push(a[0],bottom,a[1],p[0],bottom,p[1],p[0],top,p[1],a[0],top,a[1]);
    indices.push(n,n+2,n+1,n,n+3,n+2);uvs.push(0,0,1,0,1,12,0,12);
  }
  const n=positions.length/3;positions.push(...points.flatMap(p=>[p[0],top,p[1]]));uvs.push(...points.flatMap(p=>[p[0]/2.8,p[1]/2.8]));
  indices.push(...earcut(points.flat()).map(j=>n+j));VertexData.ComputeNormals(positions,indices,normals);
  // Both source contour windings are legal. Each unshared wall normal faces
  // out and the narrow roof faces up, including the offset connector.
  for(let j=0;j<=points.length;j++){
    const vertex=j*4,start=j*6,end=j===points.length?indices.length:start+6;
    const [nx,nz]=j<points.length?outwardNormal(points,j):[0,0];
    const dot=j<points.length?normals[vertex*3]*nx+normals[vertex*3+2]*nz:normals[n*3+1];
    if(dot<0)for(let k=start;k<end;k+=3)[indices[k+1],indices[k+2]]=[indices[k+2],indices[k+1]];
  }
  VertexData.ComputeNormals(positions,indices,normals);
  return {positions,indices,normals,uvs};
}

/** The five-section export interleaves window vertices. Assign a single
 * atlas cell to each connected pane using its actual triangle indices. */
export function windowAtlasUV(uvs:number[],indices:number[],seed:number){
  const parent=Uint32Array.from({length:uvs.length/2},(_,i)=>i);
  const root=(i:number):number=>parent[i]===i?i:(parent[i]=root(parent[i]));
  for(let i=0;i<indices.length;i+=3){
    const r=root(indices[i]);
    parent[root(indices[i+1])]=r;parent[root(indices[i+2])]=r;
  }
  const random=seeded(seed),slots=Uint8Array.from(parent,()=>Math.floor(random()*16));
  return uvs.map((v,i)=>{
    const slot=slots[root(i>>1)];
    return (v+(i%2?slot>>2:slot%4))/4;
  });
}

const CONCRETE='imported-ii57-concrete-',WINDOW='imported-ii57-window';
const panelConcrete=maker('ii57-concrete',(scene,wallColor:string)=>{
  const m=wallMaterial(scene,'panel-concrete',wallColor);m.name=CONCRETE+wallColor;m.backFaceCulling=false;return m;
});
const panelWindow=maker('ii57-window',scene=>{
  const m=panelWindowMaterial(scene);m.name=WINDOW;apartmentWindows(m,357,true);return m;
});
export function importedPanel(scene:Scene,b:Building,asset:PanelAsset,roof:StandardMaterial,wallColor='#e0e3db',cache?:import('./geometry-cache').BuildingGeometryCache){
  const meshes:Mesh[]=[],walls:Mesh[]=[];
  const concrete=scene.getMaterialByName(CONCRETE+wallColor) as StandardMaterial|null??panelConcrete(scene,wallColor);
  const glass=scene.getMaterialByName(WINDOW) as StandardMaterial|null??panelWindow(scene);
  const signature=JSON.stringify(['ii57',asset.sections,b.id,b.footprint,buildingProfile(b),buildingDatum(b),b.modelAsset?.value,b.panelDetail?.value]);
  for(const [blockIndex,block] of panelBlocks(b).entries())for(const [partIndex,part] of [...panelShadowParts(asset),panelFoundation(b,asset)].entries()){
    const geometry=cache?cache.get(signature+':'+blockIndex+':'+partIndex,()=>panelGeometry(b,asset,part,block)):panelGeometry(b,asset,part,block);
    const mesh=new Mesh(`${b.id}-imported-ii57-${blockIndex}-${partIndex}`,scene),data=new VertexData();
    Object.assign(data,geometry);data.applyToMesh(mesh);
    if(part.material===1&&part.uvs){
      mesh.setVerticesData('uv2',windowAtlasUV(part.uvs,part.indices,hash(b.id+'-'+blockIndex)));
    }
    mesh.material=part.material===2?roof:part.material===1?glass:concrete;
    mesh.material.backFaceCulling=false;mesh.receiveShadows=part.material!==1&&part.receiveShadows!==false;
    mesh.metadata={buildingId:b.id,asset:'motoonoff-ii57-adapted',block:blockIndex,sections:asset.sections,floors:asset.floors};
    mesh.freezeWorldMatrix();meshes.push(mesh);if(part.material!==2)walls.push(mesh);
  }
  // Narrow, original-footprint connector between offset blocks. Source roof
  // overhangs at these joins are trimmed so roofs cannot flicker over it.
  for(const [i,ring] of (b.modelAsset?.value.joins??[]).entries()){
    const mesh=new Mesh(`${b.id}-imported-ii57-join-${i}`,scene),data=new VertexData();
    Object.assign(data,panelJoinGeometry(b,ring));data.applyToMesh(mesh);mesh.material=concrete;mesh.receiveShadows=true;
    mesh.freezeWorldMatrix();meshes.push(mesh);walls.push(mesh);
  }
  return {meshes,walls,...buildingDatum(b),height:buildingProfile(b).bodyHeight};
}
