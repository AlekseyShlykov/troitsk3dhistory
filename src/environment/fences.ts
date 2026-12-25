import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {CreateBoxVertexData} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {Vector3,Matrix,Quaternion} from '@babylonjs/core/Maths/math.vector';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Scene} from '@babylonjs/core/scene';
import type {Fence,Point,WorldData,Year} from '../world/types';
import type {Solids} from '../player/collision';
import {Batches} from './batch';
import {terrainHeight} from '../world/math';
import {material,named} from './materials';
import {SECTOR} from './sector';
import {fadeBeyond,placeInstances,Shapes} from '../world/upload';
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
const po2Material=(scene:Scene,color:string)=>named(scene,'fence-po2-'+color,()=>castPanel(scene,color));
function castPanel(scene:Scene,color:string){
 const m=material(scene,'fence-po2-'+color,'#ffffff'),tex=new DynamicTexture('fence-po2-relief',{width:512,height:256},scene,true),c=tex.getContext() as CanvasRenderingContext2D;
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
 tex.update(false);m.diffuseTexture=tex;return m;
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
const PANEL=3,PO2_CELL=SECTOR/3;
function po2Shape(scene:Scene,a:FenceAsset){
 const mesh=new Mesh('fence-po2',scene),vd=new VertexData(),normals:number[]=[];
 VertexData.ComputeNormals(a.positions,a.indices,normals);vd.positions=a.positions;vd.indices=a.indices;vd.normals=normals;vd.uvs=a.uvs;vd.applyToMesh(mesh);
 return mesh;
}
/** The distant slab. The bottom of the source is buried: it keeps the full width,
 * thickness, top and slope of a panel at the same anchors, and wears a picture of
 * the model (back | front, `scripts/assets/fence_po2_far.py`), so that nothing
 * changes along a fence that is seen to its end. */
export function slabShape(scene:Scene){
 const mesh=new Mesh('fence-po2-slab',scene),slab=CreateBoxVertexData({width:1,height:.82,depth:.16});
 slab.transform(Matrix.Translation(.5,.59,0));
 const p=slab.positions!,n=slab.normals!,uv=slab.uvs!;
 for(let i=0;i<p.length/3;i++){
  const x=p[i*3],y=p[i*3+1],front=n[i*3+2]>.5;
  // Top and ends show the plain rim of the panel.
  uv[i*2]=Math.abs(n[i*3+2])>.5?(front?.5:0)+.004+x*.492:.51+.012*(p[i*3+2]>0?1:0);uv[i*2+1]=1-y;
 }
 slab.applyToMesh(mesh);return mesh;
}
/** Tall grey or painted concrete is cast in panels; low parapets, brick and retaining walls stay plain. */
export function isFramed(f:Fence){
 const [r,,b]=[1,3,5].map(i=>parseInt(f.color.slice(i,i+2),16));
 return !f.smooth&&f.height>1.35&&r-b<40;
}
/** Grey and whitewashed panels share one material; only panels painted in a clear colour get their own. */
export function po2Tint(color:string){
 const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 return Math.max(r,g,b)-Math.min(r,g,b)>40?color:'';
}
const FAR_PANEL='po2-far.webp';
const po2ModelMaterial=(scene:Scene,picture:string,tint='')=>named(scene,'fence-po2-'+picture+tint,()=>{
 const far=picture===FAR_PANEL,m=new StandardMaterial('fence-po2-'+(far?'distant':'model')+tint,scene);
 // With smaller copies of the picture the concrete stays calm at a distance and along the fence.
 const skin=new Texture(`${import.meta.env.BASE_URL}assets/fences/${picture}`,scene,false,false,Texture.TRILINEAR_SAMPLINGMODE);skin.anisotropicFilteringLevel=8;if(far)skin.wrapU=skin.wrapV=Texture.CLAMP_ADDRESSMODE;
 m.diffuseTexture=skin;m.specularColor.set(.05,.05,.05);m.backFaceCulling=false;
 // Typical Troitsk PO-2 panels are whitewashed: lift the source's dark concrete.
 m.diffuseColor.set(1.75,1.75,1.7);m.emissiveColor.set(.12,.12,.12);
 if(tint){const c=Color3.FromHexString(tint);m.diffuseColor.set(c.r*2.3,c.g*2.3,c.b*2.3);m.emissiveColor.set(c.r*.14,c.g*.14,c.b*.14);}
 return m;
});
/** Ribs of a profiled steel sheet, one every 118 mm of a 2.6 m panel. The grey
 * strip is shared; the paint of the fence comes from the material. */
function profiledSheet(scene:Scene){
 const tex=new DynamicTexture('fence-profiled-sheet',{width:512,height:4},scene,true),c=tex.getContext() as CanvasRenderingContext2D,ribs=22;
 for(let x=0;x<512;x++){const t=(x/512*ribs)%1,v=t<.12?1:t<.5?.94:t<.62?.66:.86;c.fillStyle=`rgb(${v*255},${v*255},${v*255})`;c.fillRect(x,0,1,4);}
 tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;tex.update(false);return tex;
}
/** A cast panel: a plain field framed by a raised rim, lit from the upper left. */
function framedPanel(scene:Scene){
 const tex=new DynamicTexture('fence-framed-panel',{width:256,height:192},scene,true),c=tex.getContext() as CanvasRenderingContext2D,g=(v:number)=>`rgb(${v},${v},${v})`;
 c.fillStyle=g(238);c.fillRect(0,0,256,192);c.fillStyle=g(214);c.fillRect(14,14,228,156);
 c.fillStyle=g(150);c.fillRect(14,14,228,5);c.fillRect(14,14,4,156);c.fillStyle=g(255);c.fillRect(18,165,224,5);c.fillRect(238,19,4,151);
 let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let k=0;k<60;k++){c.fillStyle=`rgba(80,74,62,${.03+rnd()*.06})`;c.beginPath();c.ellipse(rnd()*256,120+rnd()*72,4+rnd()*16,2+rnd()*9,0,0,Math.PI*2);c.fill();}
 tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;tex.update(false);return tex;
}
export function renderFences(...told:Parameters<typeof fencesInSteps>){for(const _ of fencesInSteps(...told));}
/** Fences of a street, some hundred parts a step. */
export function* fencesInSteps(scene:Scene,fs:Fence[],batch:Batches,collision:Solids,meshes:Mesh[],shapes=new Shapes(scene)):Generator<void,void>{
 let done=0;
 const get=(f:Fence)=>{const key=f.style+f.color;return named(scene,'fence-'+key,()=>{
  const m=material(scene,'fence-'+key,f.color);
  if(f.style==='mesh'||f.style==='chain-link'){
   const tex=new DynamicTexture('original-wire-'+key,128,scene,true),c=tex.getContext() as CanvasRenderingContext2D;
   c.clearRect(0,0,128,128);c.strokeStyle=f.color;c.lineWidth=2.2;c.beginPath();
   if(f.style==='chain-link')for(let d=-128;d<=128;d+=64){c.moveTo(d,0);c.lineTo(d+128,128);c.moveTo(d+128,0);c.lineTo(d,128);}
   else for(let d=0;d<=128;d+=32){c.moveTo(d,0);c.lineTo(d,128);c.moveTo(0,d);c.lineTo(128,d);}
   c.stroke();tex.hasAlpha=true;tex.wrapU=tex.wrapV=Texture.WRAP_ADDRESSMODE;tex.anisotropicFilteringLevel=4;tex.update(false);m.diffuseTexture=tex;m.useAlphaFromDiffuseTexture=true;m.transparencyMode=StandardMaterial.MATERIAL_ALPHATEST;m.alphaCutOff=.3;m.backFaceCulling=false;
  }
  if(f.style==='solid-metal')m.diffuseTexture=profiledSheet(scene);
  if(f.style==='concrete')m.diffuseTexture=framedPanel(scene);
  return m;
 });};
 const white=Batches.paint(scene,'fence-paint'),tints=new Map<string,Color3>();
 const tintOf=(hex:string)=>{let c=tints.get(hex);if(!c)tints.set(hex,c=Batches.tint(hex));return c;};
 const po2Matrices:{m:Matrix;tint:string}[]=[];
 const wires=new Map<StandardMaterial,{pos:number[];uv:number[];idx:number[]}>();
 for(const f of fs){
  const tint=tintOf(f.color),wire=get(f.style==='solid-metal'||f.style==='concrete'?{...f,color:'#808080'}:f);
  let net=wires.get(wire);if(!net)wires.set(wire,net={pos:[],uv:[],idx:[]});
  const {pos,uv,idx}=net;
  for(const {a,b} of fenceRuns(f)){
   const parts={picket:8,boards:7,rail:1.2,guard:1.6}[f.style as string]??1;
   if((done+=1+parts*Math.hypot(b[0]-a[0],b[1]-a[1]))>500){done=0;yield;}
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),yaw=-Math.atan2(dz,dx),at=(s:number,h:number)=>{const x=a[0]+dx*s/len,z=a[1]+dz*s/len;return new Vector3(x,terrainHeight(x,z)+h,z);},count=Math.max(1,Math.ceil(len/2.6));
   if(f.pillars){
    const stone=tintOf(f.pillars),n=Math.max(1,Math.round(len/3.4));
    for(let i=0;i<=n;i++){batch.add('fence-pillars','box',white,at(i/n*len,f.height/2+.06),new Vector3(.4,f.height+.12,.4),yaw,0,stone);batch.add('fence-pillars','box',white,at(i/n*len,f.height+.16),new Vector3(.5,.08,.5),yaw,0,stone);}
   }
   if(f.style!=='po2'&&!(f.style==='concrete'&&isFramed(f)))for(let i=0;i<=count;i++)batch.add('fence-posts','box',white,at(i/count*len,f.height/2),new Vector3(.07,f.height+.1,.07),yaw,0,tint);
   if(f.style==='picket'){
    for(let s=.1;s<len;s+=.16)batch.add('fence-pickets','box',white,at(s,f.height/2),new Vector3(.022,f.height-.12,.025),yaw,0,tint);
    for(let i=0;i<count;i++)for(const h of [.22,f.height-.15]){const p=at(i/count*len,h),q=at((i+1)/count*len,h),v=q.subtract(p);batch.add('fence-rails','box',white,p.add(q).scale(.5),new Vector3(v.length(),.045,.045),yaw,Math.atan2(v.y,Math.hypot(v.x,v.z)),tint);}
   }else if(f.style==='rail'||f.style==='guard'){
    // Tubular handrail: two bars. Road guard: a ribbed beam near the top of short posts.
    const bars=f.style==='rail'?[[f.height,.05,.05],[f.height*.52,.045,.045]]:[[f.height-.16,.31,.035],[f.height-.08,.085,.075],[f.height-.24,.085,.075]];
    for(let i=0;i<count;i++)for(const [h,tall,thick] of bars){const p=at(i/count*len,h),q=at((i+1)/count*len,h),v=q.subtract(p);batch.add('fence-rails','box',white,p.add(q).scale(.5),new Vector3(v.length(),tall,thick),yaw,Math.atan2(v.y,Math.hypot(v.x,v.z)),tint);}
   }else if(f.style==='po2'&&fenceAsset){
    // Adapted model: ~3 m panels, legs sunk 0.25 m into the ground.
    const panels=Math.max(1,Math.round(len/PANEL)),q=Quaternion.RotationAxis(Vector3.Up(),yaw);
    for(let i=0;i<panels;i++){const s0=i/panels*len,s1=(i+1)/panels*len,p=at(s0,0),e=at(s1,0);
     po2Matrices.push({tint:po2Tint(f.color),m:Matrix.Compose(new Vector3(len/panels*1.03,f.height+.75,1),q,new Vector3(p.x,Math.min(p.y,e.y)-.25,p.z))});}
   }else if(f.style==='po2'){
    // PO-2: ~4 m panels between square concrete posts, panel bottom on the ground.
    const panels=Math.max(1,Math.round(len/4)),po2=po2Material(scene,f.color);
    for(let i=0;i<panels;i++)batch.add('fence-po2-panels','box',po2,at((i+.5)/panels*len,f.height/2+.05),new Vector3(len/panels-.06,f.height,.14),yaw);
    for(let i=0;i<=panels;i++)batch.add('fence-po2-posts','box',white,at(i/panels*len,(f.height+.25)/2),new Vector3(.24,f.height+.25,.24),yaw,0,tint);
   }else if(f.style==='boards'){
    // Upright planks 14 cm wide, a finger's breadth apart, on two rails.
    for(let s=.07;s<len;s+=.155)batch.add('fence-boards','box',white,at(s,f.height/2+.02),new Vector3(.142,f.height-.04-.05*((Math.round(s/.155)*7)%3===0?1:0),.022),yaw,0,tint);
    for(let i=0;i<count;i++)for(const h of [.35,f.height-.3]){const p=at(i/count*len,h),q=at((i+1)/count*len,h),v=q.subtract(p);batch.add('fence-rails','box',white,p.add(q).scale(.5),new Vector3(v.length(),.07,.07),yaw,Math.atan2(v.y,Math.hypot(v.x,v.z)),tint);}
   }else if(f.style==='concrete'&&isFramed(f)){
    // Cast panels about 3 m long between square posts.
    const panels=Math.max(1,Math.round(len/3));
    for(let i=0;i<panels;i++)batch.add('fence-solid','box',wire,at((i+.5)/panels*len,f.height/2),new Vector3(len/panels,f.height,.1),yaw,0,tint);
    for(let i=0;i<=panels;i++)batch.add('fence-solid-posts','box',white,at(i/panels*len,f.height/2+.03),new Vector3(.2,f.height+.06,.19),yaw,0,tint);
   }else if(f.style==='solid-metal'||f.style==='concrete'){
    const sheet=f.style==='concrete'?white:wire;
    for(let i=0;i<count;i++)batch.add('fence-solid','box',sheet,at((i+.5)/count*len,f.height/2),new Vector3(len/count,f.height,.08),yaw,0,tint);
   }else{
    // Original authored wire pattern, UVs in metres; source photos are not used.
    for(let i=0;i<count;i++){
     const p=at(i/count*len,.08),q=at((i+1)/count*len,.08),n=pos.length/3;
     pos.push(p.x,p.y,p.z,q.x,q.y,q.z,p.x,p.y+f.height-.08,p.z,q.x,q.y+f.height-.08,q.z);idx.push(n,n+2,n+1,n+1,n+2,n+3);
     uv.push(i/count*len/.8,0,(i+1)/count*len/.8,0,i/count*len/.8,f.height/.8,(i+1)/count*len/.8,f.height/.8);
    }
   }
  }
  collision.colliders.push(...fenceColliders(f));
 }
 // Netting of one kind in one mesh, whoever it belongs to.
 for(const [wire,{pos,uv,idx}] of wires)if(pos.length){
  const mesh=new Mesh(wire.name+'-wire',scene),vd=new VertexData(),normals:number[]=[];VertexData.ComputeNormals(pos,idx,normals);
  vd.positions=pos;vd.indices=idx;vd.normals=normals;vd.uvs=uv;vd.applyToMesh(mesh);
  mesh.material=wire;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();fadeBeyond(mesh,280);meshes.push(mesh);
 }
 if(po2Matrices.length&&fenceAsset){
  // One thin-instance mesh per 96 m cell so off-screen fence runs are culled.
  const cells=new Map<string,{tint:string;list:Matrix[]}>();
  for(const {m,tint} of po2Matrices){const t=m.getTranslation(),key=Math.floor(t.x/PO2_CELL)+':'+Math.floor(t.z/PO2_CELL)+tint;if(!cells.has(key))cells.set(key,{tint,list:[]});cells.get(key)!.list.push(m);}
  const paintOf=(tint:string)=>[fenceAsset!.texture,FAR_PANEL].map(picture=>po2ModelMaterial(scene,picture,tint));
  for(const [key,{list,tint}] of cells){
   const buffer=new Float32Array(list.length*16);list.forEach((m,i)=>m.copyToArray(buffer,i*16));
   const place=(mesh:Mesh,coat:StandardMaterial)=>{mesh.material=coat;mesh.isPickable=false;mesh.receiveShadows=true;placeInstances(mesh,buffer);mesh.freezeWorldMatrix();meshes.push(mesh);return mesh;};
   const [near,distant]=paintOf(tint),label='fence-po2-model-'+key;
   const mesh=place(shapes.copy('po2',label,()=>po2Shape(scene,fenceAsset!)),near);
   mesh.addLODLevel(110+mesh.getBoundingInfo().boundingSphere.radiusWorld,place(shapes.copy('po2-slab',label+'-distant',()=>slabShape(scene)),distant));
  }
 }
}
