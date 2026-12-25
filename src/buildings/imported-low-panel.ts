import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {buildingDatum,buildingProfile} from './profile';
import {maker,wallMaterial} from '../environment/materials';
import type {Building,Year} from '../world/types';

export interface LowPanelAsset {
 schemaVersion:1;id:'input-render-low-panel';floors:5;sections:2;width:number;depth:number;height:number;doors:number[];
 parts:{material:number;positions:number[];uvs:number[];indices:number[]}[];
}
export async function loadLowPanel():Promise<LowPanelAsset|undefined>{
 try{
  const response=await fetch(`${import.meta.env.BASE_URL}assets/buildings/low-panel/five-floors.json`);
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const asset:LowPanelAsset=await response.json();
  if(asset.schemaVersion!==1||asset.id!=='input-render-low-panel'||asset.floors!==5||asset.sections!==2||asset.doors.length!==2||!asset.parts?.length||!(asset.width>0&&asset.depth>0&&asset.height>0)||asset.parts.some(p=>p.positions.length%3||p.uvs.length!==p.positions.length/3*2||p.indices.some(i=>i<0||i>=p.positions.length/3)))throw new Error('Invalid low-panel geometry');
  return asset;
 }catch(error){console.warn('Low-panel asset unavailable; using procedural facade.',error);}
}
export function lowPanelFor(b:Building,year:Year,asset?:LowPanelAsset){
 const v=b.lowPanelAsset?.value;
 if(!asset||!v||v.id!==asset.id||year<v.from||b.floors.value!==asset.floors||v.corners.length!==4||v.corners.some(i=>!Number.isInteger(i)||i<0||i>=b.footprint.length)||new Set(v.corners).size!==4||b.entrances?.value.length!==v.sections||v.sections%2||v.sections<2||v.stairFractions.length!==v.sections||v.stairFractions.some((f,i)=>f<=0||f>=1||!Number.isFinite(f)||i>0&&f<=v.stairFractions[i-1]))return;
 return asset;
}
function interpolate(value:number,knots:number[][]){
 let i=knots.findIndex((k,i)=>i>0&&value<=k[0])-1;
 if(i<0)i=value>knots.at(-1)![0]?knots.length-2:0;
 const [a,b]=[knots[i],knots[i+1]];return a[1]+(value-a[0])/(b[0]-a[0])*(b[1]-a[1]);
}
export function lowPanelGeometry(b:Building,asset:LowPanelAsset,part:LowPanelAsset['parts'][number],block:number){
 const v=b.lowPanelAsset!.value,[a,p,r,q]=v.corners.map(i=>b.footprint[i]),count=v.sections/2;
 const sourceDoors=Array.from({length:count},(_,i)=>asset.doors.map(f=>(i+f)/count)).flat();
 const knots=[[0,0],...sourceDoors.map((f,i)=>[f,v.stairFractions[i]]),[1,1]];
 const {base}=buildingDatum(b),height=buildingProfile(b).bodyHeight,positions:number[]=[],indices:number[]=[],uvs:number[]=[];
 for(let k=0;k<part.indices.length;k+=3){
  const ids=part.indices.slice(k,k+3),xs=ids.map(i=>part.positions[i*3]);
  // Internal gables would be duplicate coplanar faces at repeated block joins.
  if(block>0&&xs.every(x=>Math.abs(x)<.001)||block<count-1&&xs.every(x=>Math.abs(x-asset.width)<.001))continue;
  const start=positions.length/3;
  for(const i of ids){
   const [x,y,z]=part.positions.slice(i*3,i*3+3),u=interpolate((block+x/asset.width)/count,knots),t=z/asset.depth;
   positions.push(((1-u)*a[0]+u*p[0])*(1-t)+((1-u)*q[0]+u*r[0])*t,base+y/asset.height*height,((1-u)*a[1]+u*p[1])*(1-t)+((1-u)*q[1]+u*r[1])*t);
   // glTF textures use a top-left origin; Babylon's direct Texture flips Y.
   uvs.push(part.uvs[i*2],1-part.uvs[i*2+1]);
  }
  const area=(p[0]-a[0])*(q[1]-a[1])-(p[1]-a[1])*(q[0]-a[0]);
  indices.push(start,start+(area>0?2:1),start+(area>0?1:2));
 }
 const normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);return {positions,indices,normals,uvs};
}
const lowPanelPhoto=maker('low-panel',(scene,part:number,tint:string)=>{
 const m=new StandardMaterial(`low-panel-${part}-${tint}`,scene);
 m.diffuseTexture=new Texture(`${import.meta.env.BASE_URL}assets/buildings/low-panel/material-${part}.webp`,scene);
 m.diffuseColor=Color3.FromHexString(tint);m.specularColor.set(.08,.08,.08);m.backFaceCulling=false;return m;
});
export function importedLowPanel(scene:Scene,b:Building,asset:LowPanelAsset,tint=b.lowPanelAsset!.value.tint,cache?:import('./geometry-cache').BuildingGeometryCache){
 const meshes:Mesh[]=[],walls:Mesh[]=[],binding=b.lowPanelAsset!.value;
 const signature=JSON.stringify(['low-panel',asset.id,b.id,b.footprint,buildingProfile(b),buildingDatum(b),binding.sections,binding.corners,binding.stairFractions]);
 for(let block=0;block<binding.sections/2;block++)for(const [i,part] of asset.parts.entries()){
  const name=`low-panel-${part.material}-${tint}`,existing=scene.getMaterialByName(name) as StandardMaterial|null;
  const mat=existing??lowPanelPhoto(scene,part.material,tint);
  const mesh=new Mesh(`${b.id}-imported-low-panel-${block}-${i}`,scene),vd=new VertexData();Object.assign(vd,cache?cache.get(signature+':'+block+':'+i,()=>lowPanelGeometry(b,asset,part,block)):lowPanelGeometry(b,asset,part,block));vd.applyToMesh(mesh);
  mesh.material=mat;mesh.receiveShadows=part.material!==0;mesh.metadata={buildingId:b.id,asset:'input-render-low-panel-adapted',floors:5,block};mesh.freezeWorldMatrix();meshes.push(mesh);walls.push(mesh);
 }
 // The source ends at its datum; extend a plain foundation to sloping ground.
 const {base,bottom}=buildingDatum(b),positions:number[]=[],indices:number[]=[],uvs:number[]=[];
 for(let i=0;i<b.footprint.length;i++){const a=b.footprint[i],p=b.footprint[(i+1)%b.footprint.length],n=positions.length/3;positions.push(a[0],bottom,a[1],p[0],bottom,p[1],p[0],base,p[1],a[0],base,a[1]);indices.push(n,n+2,n+1,n,n+3,n+2);uvs.push(0,0,1,0,1,1,0,1);}
 const normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);const foundation=new Mesh(b.id+'-low-panel-foundation',scene),vd=new VertexData();Object.assign(vd,{positions,indices,normals,uvs});vd.applyToMesh(foundation);foundation.material=wallMaterial(scene,'paint','#746e5f');foundation.material.backFaceCulling=false;foundation.receiveShadows=true;foundation.freezeWorldMatrix();meshes.push(foundation);walls.push(foundation);
 return {meshes,walls,base,height:buildingProfile(b).bodyHeight};
}
