import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {CreateBoxVertexData} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector';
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

/** Original texture of the standard Soviet PO-2 fence panel: a framed slab
 * with a 5x4 grid of truncated pyramids, shaded for an upper-left light. */
const po2Cache=new Map<Scene,StandardMaterial>();
function po2Material(scene:Scene,color:string){
 const key=scene.uid+color;const hit=po2Cache.get(scene);if(hit&&scene.materials.includes(hit))return hit;
 const m=material(scene,'fence-po2-'+key,'#ffffff'),tex=new DynamicTexture('fence-po2-relief',{width:512,height:256},scene,true),c=tex.getContext() as CanvasRenderingContext2D;
 c.fillStyle=color;c.fillRect(0,0,512,256);
 const frame=14,cols=5,rows=4,w=(512-2*frame)/cols,h=(256-2*frame-18)/rows;
 c.fillStyle='rgba(255,255,255,.10)';c.fillRect(0,0,512,frame);c.fillStyle='rgba(0,0,0,.10)';c.fillRect(0,256-frame-18,512,frame+18);
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const x=frame+i*w,y=frame+j*h,ix=w*.22,iy=h*.22;
  const quad=(pts:number[][],fill:string)=>{c.beginPath();pts.forEach(([px,py],k)=>k?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.fillStyle=fill;c.fill();};
  quad([[x,y],[x+w,y],[x+w-ix,y+iy],[x+ix,y+iy]],'rgba(255,255,255,.28)');
  quad([[x,y],[x+ix,y+iy],[x+ix,y+h-iy],[x,y+h]],'rgba(255,255,255,.12)');
  quad([[x+w,y],[x+w,y+h],[x+w-ix,y+h-iy],[x+w-ix,y+iy]],'rgba(0,0,0,.14)');
  quad([[x,y+h],[x+ix,y+h-iy],[x+w-ix,y+h-iy],[x+w,y+h]],'rgba(0,0,0,.24)');
  c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=1.5;c.strokeRect(x,y,w,h);
 }
 // Weathering: deterministic stains along the base and joints.
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let k=0;k<70;k++){c.fillStyle=`rgba(90,80,60,${.05+rnd()*.08})`;const x=rnd()*512,y=180+rnd()*76;c.beginPath();c.ellipse(x,y,4+rnd()*14,2+rnd()*8,0,0,Math.PI*2);c.fill();}
 tex.update(false);m.diffuseTexture=tex;po2Cache.set(scene,m);return m;
}

/** Adapted CC BY 4.0 'Fence PO-2' by Pryp (Sketchfab). Positions are (u,v,w):
 * u 0..1 along the panel, v 0..1 legs-to-top, w metres across. */
export interface FenceAsset{schemaVersion:1;id:string;texture:string;positions:number[];uvs:number[];indices:number[]}
let fenceAsset:FenceAsset|undefined;
export async function loadFenceAsset(){
 try{const r=await fetch(`${import.meta.env.BASE_URL}assets/fences/po2.json`);if(!r.ok)throw new Error('HTTP '+r.status);
  const a:FenceAsset=await r.json();if(a.schemaVersion!==1||a.positions.length%3||a.uvs.length!==a.positions.length/3*2||a.indices.some(i=>i<0||i>=a.positions.length/3))throw new Error('Invalid fence asset');
  fenceAsset=a;return a;
 }catch(error){console.warn('PO-2 fence model unavailable; using the procedural panel.',error);}
}
export const useFenceAsset=(a?:FenceAsset)=>{fenceAsset=a;};
const PANEL=3;
/** Own geometry per mesh: thin-instance matrices live in the geometry's
 * vertex buffers, so clones sharing geometry would overwrite each other. */
function po2Mesh(scene:Scene,a:FenceAsset,m:StandardMaterial,name:string){
 const mesh=new Mesh(name,scene),vd=new VertexData(),normals:number[]=[];
 VertexData.ComputeNormals(a.positions,a.indices,normals);vd.positions=a.positions;vd.indices=a.indices;vd.normals=normals;vd.uvs=a.uvs;vd.applyToMesh(mesh);
 mesh.material=m;mesh.isPickable=false;mesh.receiveShadows=true;return mesh;
}
function po2ModelMaterial(scene:Scene,a:FenceAsset){
 const m=new StandardMaterial('fence-po2-model',scene);m.diffuseTexture=new Texture(`${import.meta.env.BASE_URL}assets/fences/${a.texture}`,scene,true,false,Texture.BILINEAR_SAMPLINGMODE);m.specularColor.set(.05,.05,.05);m.backFaceCulling=false;
 // Typical Troitsk PO-2 panels are whitewashed: lift the source's dark concrete.
 m.diffuseColor.set(1.75,1.75,1.7);m.emissiveColor.set(.12,.12,.12);
 return m;
}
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
 const po2Matrices:Matrix[]=[];
 for(const f of fs){
  const paint=get({...f,style:'picket'}),wire=get(f),pos:number[]=[],uv:number[]=[],idx:number[]=[];
  for(const {a,b} of fenceRuns(f)){
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx),at=(s:number,h:number)=>{const x=a[0]+dx*s/len,z=a[1]+dz*s/len;return new Vector3(x,terrainHeight(x,z)+h,z);},count=Math.max(1,Math.ceil(len/2.6));
   for(let i=0;i<=count;i++)batch.add('fence-posts-'+f.color,'box',paint,at(i/count*len,f.height/2),new Vector3(.07,f.height+.1,.07),yaw);
   if(f.style==='picket'){
    for(let s=.1;s<len;s+=.16)batch.add('fence-pickets-'+f.color,'box',paint,at(s,f.height/2),new Vector3(.022,f.height-.12,.025),yaw);
    for(let i=0;i<count;i++)for(const h of [.22,f.height-.15]){const p=at(i/count*len,h),q=at((i+1)/count*len,h),v=q.subtract(p);batch.add('fence-rails-'+f.color,'box',paint,p.add(q).scale(.5),new Vector3(v.length(),.045,.045),yaw,Math.atan2(v.y,Math.hypot(v.x,v.z)));}
   }else if(f.style==='po2'&&fenceAsset){
    // Adapted model: ~3 m panels, legs sunk 0.25 m into the ground.
    const panels=Math.max(1,Math.round(len/PANEL)),q=Quaternion.RotationAxis(Vector3.Up(),yaw);
    for(let i=0;i<panels;i++){const s0=i/panels*len,s1=(i+1)/panels*len,p=at(s0,0),e=at(s1,0);
     po2Matrices.push(Matrix.Compose(new Vector3(len/panels*1.03,f.height+.75,1),q,new Vector3(p.x,Math.min(p.y,e.y)-.25,p.z)));}
   }else if(f.style==='po2'){
    // PO-2: ~4 m panels between square concrete posts, panel bottom on the ground.
    const panels=Math.max(1,Math.round(len/4)),po2=po2Material(scene,f.color);
    for(let i=0;i<panels;i++)batch.add('fence-po2-panels','box',po2,at((i+.5)/panels*len,f.height/2+.05),new Vector3(len/panels-.06,f.height,.14),yaw);
    for(let i=0;i<=panels;i++)batch.add('fence-po2-posts','box',paint,at(i/panels*len,(f.height+.25)/2),new Vector3(.24,f.height+.25,.24),yaw);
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
 if(po2Matrices.length&&fenceAsset){
  // One thin-instance mesh per 150 m cell so off-screen fence runs are culled.
  const cells=new Map<string,Matrix[]>();
  for(const m of po2Matrices){const t=m.getTranslation(),key=Math.floor(t.x/150)+':'+Math.floor(t.z/150);if(!cells.has(key))cells.set(key,[]);cells.get(key)!.push(m);}
  const material=po2ModelMaterial(scene,fenceAsset),distant=po2Material(scene,'#c7c5bc');let n=0;
  // The bottom 0.75 m of the 2.75 m source is buried. The distant slab
  // preserves its full width, thickness, top and slope at the same anchors.
  const slab=CreateBoxVertexData({width:1,height:.82,depth:.16});
  slab.transform(Matrix.Translation(.5,.59,0));
  for(const list of cells.values()){
   const mesh=po2Mesh(scene,fenceAsset,material,'fence-po2-model-'+n++);
   const buf=new Float32Array(list.length*16);list.forEach((m,i)=>m.copyToArray(buf,i*16));mesh.thinInstanceSetBuffer('matrix',buf,16,true);mesh.thinInstanceRefreshBoundingInfo(false);mesh.freezeWorldMatrix();meshes.push(mesh);
   const far=new Mesh(mesh.name+'-distant',scene);
   slab.applyToMesh(far);far.material=distant;far.isPickable=false;far.receiveShadows=true;
   far.thinInstanceSetBuffer('matrix',buf,16,true);far.thinInstanceRefreshBoundingInfo(false);
   far.freezeWorldMatrix();meshes.push(far);
   mesh.addLODLevel(150+mesh.getBoundingInfo().boundingSphere.radiusWorld,far);
  }
 }

}
