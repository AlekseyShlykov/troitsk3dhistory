import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Scene} from '@babylonjs/core/scene';
import type {Fence,Point,WorldData,Year} from '../world/types';
import type {CollisionWorld} from '../player/collision';
import type {Batches} from './batch';
import {terrainHeight} from '../world/math';
import {material} from './materials';
export {fencesAt} from '../timeline/environment';
/** Subtract explicitly recorded entrances; never close a path with a full ring. */
export function fenceRuns(f:Fence){
 const out:{a:Point;b:Point;segment:number}[]=[];
 for(let i=1;i<f.points.length;i++){
  const a=f.points[i-1],b=f.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.01)continue;
  const gaps=(f.gaps??[]).filter(g=>g.segment===i-1).map(g=>[Math.max(0,g.start),Math.min(len,g.end)]).filter(g=>g[1]>g[0]).sort((a,b)=>a[0]-b[0]);
  const at=(d:number):Point=>[a[0]+(b[0]-a[0])*d/len,a[1]+(b[1]-a[1])*d/len];let cursor=0;
  for(const [s,e] of [...gaps,[len,len]]){if(s>cursor+.01)out.push({a:at(cursor),b:at(s),segment:i-1});cursor=Math.max(cursor,e);}
 }
 return out;
}
export function fenceColliders(f:Fence){return fenceRuns(f).map((r,i)=>{
 const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],len=Math.hypot(dx,dz),nx=-dz/len*.055,nz=dx/len*.055,base=Math.min(terrainHeight(...r.a),terrainHeight(...r.b));
 return {id:f.id+'-'+i,polygon:[[r.a[0]+nx,r.a[1]+nz],[r.b[0]+nx,r.b[1]+nz],[r.b[0]-nx,r.b[1]-nz],[r.a[0]-nx,r.a[1]-nz]] as Point[],bottom:base,top:Math.max(terrainHeight(...r.a),terrainHeight(...r.b))+f.height};
});}
export function renderFences(scene:Scene,fs:Fence[],batch:Batches,collision:CollisionWorld,meshes:Mesh[]){
 const mats=new Map<string,StandardMaterial>();
 const get=(f:Fence)=>{const key=f.style+f.color;if(!mats.has(key)){
  const m=material(scene,'fence-'+key,f.color);
  if(f.style==='mesh'||f.style==='chain-link'){
   const tex=new DynamicTexture('original-wire-'+key,128,scene,true),c=tex.getContext() as CanvasRenderingContext2D;
   c.clearRect(0,0,128,128);c.strokeStyle=f.color;c.lineWidth=2.2;c.beginPath();
   if(f.style==='chain-link')for(let d=-128;d<=128;d+=64){c.moveTo(d,0);c.lineTo(d+128,128);c.moveTo(d+128,0);c.lineTo(d,128);}
   else for(let d=0;d<=128;d+=32){c.moveTo(d,0);c.lineTo(d,128);c.moveTo(0,d);c.lineTo(128,d);}
   c.stroke();tex.hasAlpha=true;tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;tex.update(false);m.diffuseTexture=tex;m.useAlphaFromDiffuseTexture=true;m.transparencyMode=StandardMaterial.MATERIAL_ALPHATEST;m.alphaCutOff=.3;m.backFaceCulling=false;
  }
  mats.set(key,m);
 }return mats.get(key)!;};
 for(const f of fs){
  const paint=get({...f,style:'picket'}),wire=get(f),pos:number[]=[],uv:number[]=[],idx:number[]=[];
  for(const {a,b} of fenceRuns(f)){
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx),at=(s:number,h:number)=>{const x=a[0]+dx*s/len,z=a[1]+dz*s/len;return new Vector3(x,terrainHeight(x,z)+h,z);},count=Math.max(1,Math.ceil(len/2.6));
   for(let i=0;i<=count;i++)batch.add('fence-posts-'+f.color,'box',paint,at(i/count*len,f.height/2),new Vector3(.07,f.height+.1,.07),yaw);
   if(f.style==='picket'){
    for(let s=.1;s<len;s+=.16)batch.add('fence-pickets-'+f.color,'box',paint,at(s,f.height/2),new Vector3(.022,f.height-.12,.025),yaw);
    for(let i=0;i<count;i++)for(const h of [.22,f.height-.15]){const p=at(i/count*len,h),q=at((i+1)/count*len,h),v=q.subtract(p);batch.add('fence-rails-'+f.color,'box',paint,p.add(q).scale(.5),new Vector3(v.length(),.045,.045),yaw,Math.atan2(v.y,Math.hypot(v.x,v.z)));}
   }else if(f.style==='solid-metal'||f.style==='concrete'){
    for(let i=0;i<count;i++)batch.add('fence-solid-'+f.color,'box',paint,at((i+.5)/count*len,f.height/2),new Vector3(len/count,f.height,.08),yaw);
   }else{
    // Original authored wire pattern, UVs in metres; source photos are not used.
    for(let i=0;i<count;i++){
     const p=at(i/count*len,.08),q=at((i+1)/count*len,.08),n=pos.length/3;
     pos.push(p.x,p.y,p.z,q.x,q.y,q.z,p.x,p.y+f.height-.08,p.z,q.x,q.y+f.height-.08,q.z);idx.push(n,n+2,n+1,n+1,n+2,n+3);
     uv.push(i/count*len/.8,0,(i+1)/count*len/.8,0,i/count*len/.8,f.height/.8,(i+1)/count*len/.8,f.height/.8);
    }
   }
  }
  if(pos.length){const mesh=new Mesh(f.id+'-wire',scene),vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(pos,idx,normals);vd.positions=pos;vd.indices=idx;vd.normals=normals;vd.uvs=uv;vd.applyToMesh(mesh);mesh.material=wire;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();meshes.push(mesh);}
  collision.colliders.push(...fenceColliders(f));
 }
}
