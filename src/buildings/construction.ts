import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import earcut from 'earcut';
import {buildingProfile} from './profile';
import {inPolygon,originalTerrainHeight,terrainHeight} from '../world/math';
import {Batches} from '../environment/batch';
import type {Building,Point,Year} from '../world/types';

export function frameAt(b:Building,year:Year){const f=b.constructionFrame?.value;return f&&year>=f.from&&year<=f.to?f:undefined;}

/** Perimeter and interior support grid, kept inside the source's concave plan.
 * This is a procedural construction interpretation, not a structural drawing. */
export function frameColumns(points:Point[],spacing:number,width:number):Point[]{
 if(spacing<=width||width<=0)throw new Error('Invalid construction support dimensions');
 const out:Point[]=[],add=(p:Point)=>{if(!out.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<width*1.5))out.push(p);};
 for(const [i,a] of points.entries()){
  const b=points[(i+1)%points.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/spacing));
  for(let j=0;j<n;j++)add([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
 }
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 for(let x=Math.min(...xs)+spacing/2;x<Math.max(...xs);x+=spacing)for(let z=Math.min(...zs)+spacing/2;z<Math.max(...zs);z+=spacing){
  if([[x,z],[x-width,z-width],[x+width,z-width],[x-width,z+width],[x+width,z+width]].every(p=>inPolygon(p as Point,points)))add([x,z]);
 }
 return out;
}

export function slabGeometry(points:Point[],top:number,thickness:number){
 const positions:number[]=[],indices:number[]=[],uvs:number[]=[];
 const face=(p:number[][])=>{const start=positions.length/3;p.forEach(v=>{positions.push(...v);uvs.push(v[0]/4,v[2]/4);});indices.push(start,start+1,start+2,start,start+2,start+3);};
 const tris=earcut(points.flat());
 for(let i=0;i<tris.length;i+=3){
  const [a,b,c]=tris.slice(i,i+3).map(n=>points[n]);
  const up=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
  const order=up>0?[a,b,c]:[a,c,b],start=positions.length/3;
  order.forEach(p=>{positions.push(p[0],top,p[1]);uvs.push(p[0]/4,p[1]/4);});indices.push(start,start+1,start+2);
  order.reverse().forEach(p=>{positions.push(p[0],top-thickness,p[1]);uvs.push(p[0]/4,p[1]/4);});indices.push(start+3,start+4,start+5);
 }
 for(const [i,a] of points.entries()){const b=points[(i+1)%points.length];face([[a[0],top,a[1]],[b[0],top,b[1]],[b[0],top-thickness,b[1]],[a[0],top-thickness,a[1]]]);}
 return {positions,indices,uvs};
}

export function constructionFrame(scene:Scene,b:Building,year:Year,batches:Batches,concrete:StandardMaterial){
 const f=frameAt(b,year);if(!f)throw new Error('No dated construction frame: '+b.id);
 const profile=buildingProfile(b),heights=b.footprint.map(p=>originalTerrainHeight(...p)).sort((a,b)=>a-b),n=heights.length;
 const base=(heights[Math.floor((n-1)/2)]+heights[Math.floor(n/2)])/2-.05;
 const bottom=Math.min(...b.footprint.map(p=>terrainHeight(...p)))-.4;
 const tops=[...profile.levels.slice(0,-1),profile.bodyHeight],positions:number[]=[],indices:number[]=[],uvs:number[]=[];
 for(const [i,top] of tops.entries()){
  // The ground slab has an inferred foundation down to the lowest ground;
  // upper decks keep their own thickness rather than floating above a slope.
  const g=slabGeometry(b.footprint,base+top,i===0?base+top-bottom:f.slabThickness),offset=positions.length/3;
  positions.push(...g.positions);indices.push(...g.indices.map(i=>i+offset));uvs.push(...g.uvs);
 }
 const mesh=new Mesh(b.id+'-construction-frame',scene),vd=new VertexData(),normals:number[]=[];
 VertexData.ComputeNormals(positions,indices,normals);vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.uvs=uvs;vd.applyToMesh(mesh);
 mesh.material=concrete;mesh.metadata={buildingId:b.id};mesh.receiveShadows=true;mesh.freezeWorldMatrix();
 const low=tops[0],high=tops.at(-1)!;
 for(const p of frameColumns(b.footprint,f.baySpacing,f.columnWidth))batches.add('construction-columns','box',concrete,new Vector3(p[0],base+(low+high)/2,p[1]),new Vector3(f.columnWidth,high-low,f.columnWidth));
 return {meshes:[mesh],walls:[mesh],base,height:profile.bodyHeight};
}

type Crane={position:Point;height:number;yaw:number};
export function craneSolid(id:string,{position:[x,z],height,yaw}:Crane){
 const base=terrainHeight(x,z),c=Math.cos(yaw),s=Math.sin(yaw);
 const polygon=[[-1.9,-1.9],[1.9,-1.9],[1.9,1.9],[-1.9,1.9]].map(([u,v]):Point=>[x+u*c+v*s,z-u*s+v*c]);
 return {id,polygon,bottom:base-.1,top:base+height};
}
/** Static lattice crane. Reuse thin-instance batches for the diagonal braces. */
export function towerCrane(crane:Crane,batch:Batches,m:Record<string,StandardMaterial>){
 const {position:[x,z],height:h,yaw}=crane,base=terrainHeight(x,z);
 const at=(s:number,y:number,d:number)=>new Vector3(x+s*Math.cos(yaw)+d*Math.sin(yaw),base+y,z-s*Math.sin(yaw)+d*Math.cos(yaw));
 const block=(mat:StandardMaterial,s:number,y:number,d:number,w:number,t:number,l:number)=>
  batch.add('crane-'+mat.name,'box',mat,at(s,y,d),new Vector3(w,t,l),yaw);
 const beam=(a:Vector3,b:Vector3,size=.1,mat=m.playYellow)=>{
  const v=b.subtract(a);
  batch.add('crane-'+mat.name,'box',mat,a.add(b).scale(.5),new Vector3(size,size,v.length()),Math.atan2(v.x,v.z),-Math.atan2(v.y,Math.hypot(v.x,v.z)));
 };
 block(m.trim,0,.47,0,3.8,1.08,3.8);
 for(const side of [-.8,.8]){
  for(const d of [-.8,.8])block(m.playYellow,side,h/2,d,.17,h,.17);
  for(let i=0;i<12;i++){
   const k=i%2?.8:-.8,y=i*h/12,top=(i+1)*h/12;
   beam(at(side,y,k),at(side,top,-k));beam(at(k,y,side),at(-k,top,side));
  }
  block(m.playYellow,side,h,9,.14,.14,34);
  for(let j=-8;j<26;j+=2){
   beam(at(side,h,j),at(0,h+1.5,j+1));
   beam(at(0,h+1.5,j+1),at(side,h,j+2));
  }
  beam(at(side,h,0),at(0,h+6,0),.14);
 }
 block(m.playYellow,0,h+1.5,9,.14,.14,34);
 block(m.trim,0,h-.6,-6.8,2.4,1.2,2.4);
 block(m.balconyGlass,1.25,h-1,1.25,1.4,2,1.85);
 for(const end of [-7,20])beam(at(0,h+6,0),at(0,h+1.55,end),.06,m.metal);
 block(m.metal,0,h-2.7,15,.05,5.4,.05);
 block(m.oxide,0,h-5.6,15,.34,.45,.32);
}
