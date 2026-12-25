import {placeInstances,Shapes,weld} from '../world/upload';
import {SECTOR} from './sector';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';
import type {Scene} from '@babylonjs/core/scene';
import type {Building,Point,WorldData,Year} from '../world/types';
import type {Collider,Solids} from '../player/collision';
import {hash,inPolygon,nearestOnSegment,terrainHeight} from '../world/math';
import {roadsAt,spacesAt} from '../timeline/environment';
import {isPedestrian} from './surfaces';
import {parkingAt,parkingSlots} from './parking';
import {stopsAt} from './stops';

export interface VehicleModel {id:string;dimensions:number[];positions:number[];uvs:number[];indices:number[];normals?:number[]}
export interface VehicleAssets {schemaVersion:1;models:VehicleModel[]}
export interface FleetPolicy {seed:number;periods:{year:Year;limit:number;models:{id:string;texture:string;weight:number}[]}[];note:string}
export interface VehiclePlacement {id:string;model:string;texture:string;position:Point;yaw:number;polygon:Point[];dimensions:number[];road?:string;parking?:string}
/** A placement without what follows from its model and place. */
export type ParkedCar=Omit<VehiclePlacement,'polygon'|'dimensions'>;
export function placedCar(car:ParkedCar):VehiclePlacement{const d=vehicleDimensions[car.model];return {...car,dimensions:d,polygon:vehiclePolygon(car.position,car.yaw,d[0],d[2])};}
export const vehicleDimensions:Record<string,number[]>={'vaz-classic':[1.61,1.44,4.07],sedan:[1.78,1.48,4.5],hatchback:[1.78,1.48,4.1],suv:[1.88,1.76,4.65],van:[1.94,1.95,4.9]};
export async function loadVehicles():Promise<VehicleAssets|undefined>{
 try{const response=await fetch(`${import.meta.env.BASE_URL}assets/vehicles/models.json`);if(!response.ok)throw new Error('HTTP '+response.status);
  const data:VehicleAssets=await response.json();if(data.schemaVersion!==1||!data.models?.length)throw new Error('Invalid vehicle library');
  for(const m of data.models){if(!vehicleDimensions[m.id]||m.positions.length%3||m.uvs.length!==m.positions.length/3*2||!m.positions.every(Number.isFinite)||m.indices.some(i=>!Number.isInteger(i)||i<0||i>=m.positions.length/3))throw new Error('Invalid vehicle geometry');m.normals=[];VertexData.ComputeNormals(m.positions,m.indices,m.normals);}
  return data;
 }catch(error){console.warn('Vehicle templates unavailable; keeping the procedural fallback.',error);}
}
const bounds=(p:Point[])=>[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))];
const overlap=(a:number[],b:number[])=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
function crosses(a:Point,b:Point,c:Point,d:Point){const dx=b[0]-a[0],dz=b[1]-a[1],sx=d[0]-c[0],sz=d[1]-c[1],den=dx*sz-dz*sx;if(Math.abs(den)<1e-8)return false;const t=((c[0]-a[0])*sz-(c[1]-a[1])*sx)/den,u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/den;return t>=0&&t<=1&&u>=0&&u<=1;}
export function polygonsOverlap(a:Point[],b:Point[]){return a.some(p=>inPolygon(p,b))||b.some(p=>inPolygon(p,a))||a.some((p,i)=>b.some((q,j)=>crosses(p,a[(i+1)%a.length],q,b[(j+1)%b.length])));}
export function vehiclePolygon(position:Point,yaw:number,width:number,length:number){const c=Math.cos(yaw),s=Math.sin(yaw);return [[-width/2,-length/2],[width/2,-length/2],[width/2,length/2],[-width/2,length/2]].map(([x,z])=>[position[0]+x*c+z*s,position[1]-x*s+z*c] as Point);}
class PolygonIndex {
 private cells=new Map<string,{polygon:Point[];box:number[]}[]>();
 add(polygon:Point[]){const box=bounds(polygon),item={polygon,box};this.each(box,key=>{if(!this.cells.has(key))this.cells.set(key,[]);this.cells.get(key)!.push(item);});}
 private each(b:number[],fn:(key:string)=>void){for(let x=Math.floor(b[0]/12);x<=Math.floor(b[2]/12);x++)for(let z=Math.floor(b[1]/12);z<=Math.floor(b[3]/12);z++)fn(x+':'+z);}
 blocked(polygon:Point[]){const box=bounds(polygon),seen=new Set<object>();let hit=false;this.each(box,key=>{if(hit)return;for(const item of this.cells.get(key)??[]){if(seen.has(item))continue;seen.add(item);if(overlap(box,item.box)&&polygonsOverlap(polygon,item.polygon)){hit=true;break;}}});return hit;}
}
/** Positions and era proportions are deterministic scene dressing, not a census
 * or simulated moving traffic. Entire car footprints keep paths/door aprons open. */
export function fleetLayout(data:WorldData,buildings:Building[],year:Year,colliders:Collider[]=[]){
 const policy=data.environment?.fleet,period=policy?.periods.find(p=>p.year===year);if(!policy||!period)return [];
 const routes=roadsAt(data,year),blocked=new PolygonIndex(),vehicles:VehiclePlacement[]=[];
 for(const c of colliders)blocked.add(c.polygon);
 for(const b of buildings){blocked.add(b.footprint);for(const e of b.entrances?.value??[]){const [x,z]=e.position;blocked.add([[x-4,z-4],[x+4,z-4],[x+4,z+4],[x-4,z+4]]);}}
 for(const r of routes.filter(isPedestrian))for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len>0)blocked.add(vehiclePolygon([(a[0]+b[0])/2,(a[1]+b[1])/2],Math.atan2(b[0]-a[0],b[1]-a[1]),r.width+.6,len+.6));}
 for(const s of spacesAt(data,year))blocked.add(s.points);
 for(const s of stopsAt(data,year)){const [x,z]=s.position;blocked.add([[x-7,z-7],[x+7,z-7],[x+7,z+7],[x-7,z+7]]);}
 const choose=(seed:number)=>{let n=(seed%100000)/100000*period.models.reduce((s,m)=>s+m.weight,0);return period.models.find(m=>(n-=m.weight)<0)??period.models.at(-1)!;};
 const accept=(id:string,position:Point,yaw:number,extra:{road?:string;parking?:string})=>{
  const m=choose(hash(id+policy.seed)),dim=vehicleDimensions[m.id];if(!dim)return;
  const polygon=vehiclePolygon(position,yaw,dim[0]+.25,dim[2]+.4),[x,z]=position,b=data.meta.bounds;
  if(polygon.some(([x,z])=>x<b[0]+1||x>b[2]-1||z<b[1]+1||z>b[3]-1)||data.meta.playableAreas&&!data.meta.playableAreas.some(a=>inPolygon(position,a)))return;
  if(Math.hypot(x-data.meta.spawn[0],z-data.meta.spawn[1])<10||blocked.blocked(polygon))return;
  vehicles.push({id,model:m.id,texture:m.texture,position,yaw,polygon:vehiclePolygon(position,yaw,dim[0],dim[2]),dimensions:dim,...extra});blocked.add(polygon);
 };
 const lots=parkingAt(data,year);
 for(const p of lots)for(const slot of parkingSlots(p))if(hash(slot.id)%100<75)accept('vehicle-'+slot.id,slot.position,slot.yaw,{parking:p.id});
 // Keep the entire mouth of each parking bay clear of the second
 // pass that places cars along unmarked streets.
 for(const p of lots)blocked.add(p.points);
 const streets=routes.filter(r=>['secondary','secondary_link','tertiary','residential','service'].includes(r.kind)&&!['dirt','ground','unpaved'].includes(r.surface??'')&&r.width>=3.7),junctions=streets.flatMap(r=>[r.points[0],r.points.at(-1)!]);
 const candidates:{id:string;position:Point;yaw:number;road:string;rank:number}[]=[];
 for(const r of streets)for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<10)continue;
  const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
  // Two rows would seal a four-metre courtyard drive. Keep narrow ways to
  // one deterministic parking side, leaving a continuous walking/riding gap.
  const sides=r.width<6?[hash(r.id)%2?1:-1]:[-1,1];
  for(let d=5;d<length-4;d+=8)for(const side of sides){
   const offset=(r.width/2-1.08)*side,position:Point=[a[0]+dx*d-dz*offset,a[1]+dz*d+dx*offset];
   if(junctions.some(p=>Math.hypot(p[0]-position[0],p[1]-position[1])<7))continue;
   const id=`vehicle-${r.id}-${i}-${d}-${side}`;candidates.push({id,position,yaw:Math.atan2(dx,dz)+(side>0?Math.PI:0),road:r.id,rank:hash(id+policy.seed)});
  }
 }
 for(const c of candidates.sort((a,b)=>a.rank-b.rank)){if(vehicles.length>=period.limit)break;accept(c.id,c.position,c.yaw,{road:c.road});}
 return vehicles;
}
/** Car seen from beyond the next courtyard: the body stays exact, and each wheel (a separate
 * part of 332 triangles, half of the whole model) becomes an eight-sided disc in its place. */
export function distantVehicle(m:VehicleModel){
 const parent:number[]=[],place=new Map<number,number>(),find=(i:number)=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
 const joint=Array.from({length:m.positions.length/3},(_,i)=>{
  const key=[0,1,2].reduce((n,k)=>n*131072+Math.round(m.positions[i*3+k]*1000)+65536,0);
  if(!place.has(key)){place.set(key,parent.length);parent.push(parent.length);}
  return place.get(key)!;
 });
 for(let i=0;i<m.indices.length;i+=3)for(const k of [1,2])parent[find(joint[m.indices[i+k]])]=find(joint[m.indices[i]]);
 const parts=new Map<number,number[]>();
 for(let i=0;i<m.indices.length;i++){const key=find(joint[m.indices[i]]);if(!parts.has(key))parts.set(key,[]);parts.get(key)!.push(m.indices[i]);}
 const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
 const vertex=(p:number[],uv:number[])=>{positions.push(...p);uvs.push(...uv);return positions.length/3-1;};
 for(const part of parts.values()){
  const axes=[0,1,2].map(k=>{const v=part.map(i=>m.positions[i*3+k]);return v.reduce((b,x)=>[Math.min(b[0],x),Math.max(b[1],x)],[Infinity,-Infinity]);});
  const size=axes.map(([a,b])=>b-a);
  if(part.length<600||Math.max(...size)>1.2){
   const copy=new Map<number,number>();
   for(const i of part){if(!copy.has(i))copy.set(i,vertex(m.positions.slice(i*3,i*3+3),m.uvs.slice(i*2,i*2+2)));indices.push(copy.get(i)!);}
   continue;
  }
  // Most used palette points of the wheel: the tyre, then the hub on its faces.
  const used=new Map<string,number>();for(const i of part){const key=m.uvs[i*2]+' '+m.uvs[i*2+1];used.set(key,(used.get(key)??0)+1);}
  const colours=[...used].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([key])=>key.split(' ').map(Number)),tyre=colours[0],hub=colours[1]??tyre;
  const axle=size.indexOf(Math.min(...size)),[u,v]=[0,1,2].filter(k=>k!==axle);
  const rim=(side:number,k:number)=>{const p=[0,0,0],a=k/8*Math.PI*2;p[axle]=axes[axle][side];p[u]=(axes[u][0]+axes[u][1])/2+Math.cos(a)*size[u]/2;p[v]=(axes[v][0]+axes[v][1])/2+Math.sin(a)*size[v]/2;return p;};
  for(let k=0;k<8;k++){const q=[rim(0,k),rim(0,k+1),rim(1,k+1),rim(1,k)].map(p=>vertex(p,tyre));indices.push(q[0],q[1],q[2],q[0],q[2],q[3]);}
  for(const side of [0,1]){const q=Array.from({length:8},(_,k)=>vertex(rim(side,k),hub));for(let k=1;k<7;k++)indices.push(q[0],q[k],q[k+1]);}
 }
 const normals:number[]=[];VertexData.ComputeNormals(positions,indices,normals);
 return {positions,uvs,indices,normals};
}
/** Car on the far side of a yard: corners closer than a hand's breadth fall together. */
export function hazyVehicle(m:VehicleModel,near=distantVehicle(m)){
 const step=.22,positions=near.positions.map(v=>Math.round(v/step)*step),indices:number[]=[],seen=new Set<string>();
 const at=(i:number)=>positions.slice(i*3,i*3+3).join();
 for(let i=0;i<near.indices.length;i+=3){
  const face=near.indices.slice(i,i+3),corners=face.map(at),key=corners.slice().sort().join('|');
  if(new Set(corners).size===3&&!seen.has(key)){seen.add(key);indices.push(...face);}
 }
 const joint=weld({positions,uvs:near.uvs,indices,normals:positions.map(()=>0)});
 VertexData.ComputeNormals(joint.positions,joint.indices,joint.normals);
 return joint;
}
/** Whole wheels up to this distance from the edge of a group of cars. */
const WHOLE_CAR=35,HAZY_CAR=110,CAR_CELL=SECTOR/3;
/** A car farther than this is under 16 pixels long and already in the haze. */
const LAST_CAR=260;
export function renderVehicles(scene:Scene,placements:VehiclePlacement[],assets:VehicleAssets,meshes:Mesh[],collision:Solids,height:(x:number,z:number)=>number,shapes=new Shapes(scene)){
 const groups=new Map<string,{mesh:Mesh;matrices:number[];model:VehicleModel}>();
 /** One copy of each model on the graphics card, however many places it is parked in. */
 const shapeOf=(name:string,id:string,data:()=>object)=>shapes.copy('vehicle-'+id,name,()=>{const mesh=new Mesh(id,scene),vd=new VertexData();Object.assign(vd,data());vd.applyToMesh(mesh);return mesh;});
 for(const p of placements){const source=assets.models.find(m=>m.id===p.model);if(!source)continue;
  const key=p.model+'/'+p.texture;
  // A single bounds box for the fleet used to submit every car in the city; small
  // cells also let a parking lot in the next courtyard switch to the light model.
  const tile=key+'-cell-'+Math.floor(p.position[0]/CAR_CELL)+':'+Math.floor(p.position[1]/CAR_CELL);
  let group=groups.get(tile);
  if(!group){
   const existing=scene.getMaterialByName('vehicle-'+key) as StandardMaterial|null;
   const mat=existing??new StandardMaterial('vehicle-'+key,scene);
   if(!existing){mat.diffuseTexture=new Texture(`${import.meta.env.BASE_URL}assets/vehicles/${p.texture}`,scene);mat.specularColor.set(.12,.12,.12);mat.backFaceCulling=false;
   if(p.model==='vaz-classic'){mat.diffuseTexture.updateSamplingMode(Texture.NEAREST_SAMPLINGMODE);mat.diffuseTexture.anisotropicFilteringLevel=2;}
   }
   const mesh=shapeOf('vehicle-'+tile,p.model,()=>weld({...source,normals:source.normals!}));mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=true;group={mesh,matrices:[],model:source};groups.set(tile,group);meshes.push(mesh);}
  const y=height(...p.position),front:Point=[p.position[0]+Math.sin(p.yaw)*p.dimensions[2]*.3,p.position[1]+Math.cos(p.yaw)*p.dimensions[2]*.3],back:Point=[2*p.position[0]-front[0],2*p.position[1]-front[1]],pitch=-Math.atan2(height(...front)-height(...back),p.dimensions[2]*.6);
  const matrix=Matrix.Compose(Vector3.One(),Quaternion.RotationYawPitchRoll(p.yaw,pitch,0),new Vector3(p.position[0],y,p.position[1]));group.matrices.push(...matrix.asArray());
  collision.colliders.push({id:p.id,polygon:p.polygon,bottom:y,top:y+p.dimensions[1]});
 }
 for(const {mesh,matrices,model} of groups.values()){
  const buffer=new Float32Array(matrices);placeInstances(mesh,buffer);mesh.freezeWorldMatrix();
  mesh.addLODLevel(LAST_CAR+mesh.getBoundingInfo().boundingSphere.radiusWorld,null);
  if(model.indices.length<1500)continue;// the classic saloon is already a 92-triangle model
  let light:ReturnType<typeof distantVehicle>|undefined;const near=()=>light??=distantVehicle(model);
  for(const [suffix,from,shape] of [['-distant',WHOLE_CAR,()=>weld(near())],['-hazy',HAZY_CAR,()=>hazyVehicle(model,near())]] as const){
   const far=shapeOf(mesh.name+suffix,model.id+suffix,shape);
   far.material=mesh.material;far.isPickable=false;far.receiveShadows=false;
   placeInstances(far,buffer);far.freezeWorldMatrix();meshes.push(far);
   mesh.addLODLevel(from+mesh.getBoundingInfo().boundingSphere.radiusWorld,far);
  }
 }
}
