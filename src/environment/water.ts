import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {Scene} from '@babylonjs/core/scene';
import type {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture';
import {Texture} from '@babylonjs/core/Materials/Textures/texture';
import earcut from 'earcut';
import {seeded,terrainHeight} from '../world/math';
import {elevation} from '../world/elevation';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import type {CollisionWorld} from '../player/collision';
import type {Batches} from './batch';
import type {GroundStrip} from './surfaces';
import {material as plain} from './materials';
import type {Point,WaterBody,WorldData,Year} from '../world/types';

export const waterAt=(data:WorldData,year:Year)=>(data.environment?.water??[]).filter(w=>w.from<=year&&w.to>=year);
/** Levels are recorded as absolute heights; the scene counts from the DEM reference. */
const sceneLevel=(level:number)=>level-(elevation()?.reference??0);

/** Points every `step` metres with the unit normal to the left. */
function stations(line:Point[],step:number){
  const out:{p:Point;n:Point}[]=[];
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/step));
    const before=line[i-2]??a,after=line[i+1]??b;
    const normal=(p:Point,q:Point):Point=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [-(q[1]-p[1])/d,(q[0]-p[0])/d];};
    const start=normal(before,b),end=normal(a,after);
    for(let k=i===1?0:1;k<=n;k++){
      const t=k/n,u=start[0]+(end[0]-start[0])*t,v=start[1]+(end[1]-start[1])*t,d=Math.hypot(u,v)||1;
      out.push({p:[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],n:[u/d,v/d]});
    }
  }
  return out;
}

export function waterGeometry(w:WaterBody){
  const positions:number[]=[],indices:number[]=[];
  if(w.kind==='dam'||w.kind==='pier'||w.kind==='pipe')return {positions,indices};
  if(w.kind==='sheet'){
    const y=sceneLevel(w.level!);
    for(const [x,z] of w.points)positions.push(x,y,z);
    const faces=earcut(w.points.flat());
    for(let k=0;k<faces.length;k+=3){
      const [a,b,c]=[faces[k],faces[k+1],faces[k+2]].map(i=>w.points[i]);
      const up=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0;
      indices.push(faces[k],...(up?[faces[k+1],faces[k+2]]:[faces[k+2],faces[k+1]]));
    }
  }else{
    const half=w.width!/2,list=stations(w.points,w.kind==='stream'?1.5:4);
    for(const {p,n} of list)for(const side of [1,-1]){
      const x=p[0]+n[0]*half*side,z=p[1]+n[1]*half*side;
      positions.push(x,w.kind==='stream'?terrainHeight(x,z)+.05:sceneLevel(w.level!),z);
    }
    for(let i=1;i<list.length;i++){const k=2*i;indices.push(k-2,k-1,k,k,k-1,k+1);}
  }
  return {positions,indices};
}

/** Water that stops a walker. A road bank across the channel stays open, and
 * the outline of the pond leaves the piers and the footbridge of the year free. */
export function waterColliders(w:WaterBody,year?:Year){
  if(w.kind==='stream'||w.kind==='dam'||w.kind==='pier'||w.kind==='pipe')return [];
  const y=sceneLevel(w.level!);
  if(w.kind==='sheet')return [{id:w.id,polygon:w.shores?.[year??0]??w.shore??w.points,bottom:y-4,top:y+.8}];
  const half=w.width!/2-4.6,list=stations(w.points,4),out=[];
  for(let i=1;i<list.length;i++){
    const a=list[i-1],b=list[i];
    if([a.p,b.p].some(p=>terrainHeight(...p)>y+.5))continue;
    const at=(s:typeof a,k:number):Point=>[s.p[0]+s.n[0]*k,s.p[1]+s.n[1]*k];
    out.push({id:w.id+'-'+i,polygon:[at(a,half),at(b,half),at(b,-half),at(a,-half)],bottom:y-4,top:y+.8});
  }
  return out;
}

/** Straight pieces of the weir: the crest carries a service footbridge between
 * two railings, the middle stretch lets the water over a sill between piers. */
export function damPieces(w:WaterBody){
  const total=w.points.slice(1).reduce((v,p,i)=>v+Math.hypot(p[0]-w.points[i][0],p[1]-w.points[i][1]),0);
  const out:{a:Point;b:Point;yaw:number;length:number;spill:boolean}[]=[];let run=0;
  for(let i=1;i<w.points.length;i++){
    const [a,b]=[w.points[i-1],w.points[i]],length=Math.hypot(b[0]-a[0],b[1]-a[1]),middle=(run+length/2)/total;
    out.push({a,b,length,yaw:-Math.atan2(b[1]-a[1],b[0]-a[0]),spill:middle>.16&&middle<.52});run+=length;
  }
  return out;
}
export function damDeck(w:WaterBody):GroundStrip[]{
  const y=sceneLevel(w.level!),half=w.width!/2;
  return damPieces(w).map(({a,b,length})=>{
    const nx=-(b[1]-a[1])/length*half,nz=(b[0]-a[0])/length*half,points:Point[]=[[a[0]+nx,a[1]+nz],[a[0]-nx,a[1]-nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz]];
    return {points,heights:[y,y,y,y],bounds:[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]};
  });
}
function renderDam(scene:Scene,w:WaterBody,batches:Batches,collision:CollisionWorld){
  const y=sceneLevel(w.level!),width=w.width!,concrete=plain(scene,'dam-concrete','#84827a'),steel=plain(scene,'dam-rail','#5d6a6e'),foam=plain(scene,'dam-foam','#c9d5d2');
  for(const [i,{a,b,length,yaw,spill}] of damPieces(w).entries()){
    const nx=-(b[1]-a[1])/length,nz=(b[0]-a[0])/length,at=(t:number,d:number,h:number)=>new Vector3(a[0]+(b[0]-a[0])*t+nx*d,h,a[1]+(b[1]-a[1])*t+nz*d);
    const box=(key:string,mat:StandardMaterial,p:Vector3,size:[number,number,number],pitch=0)=>batches.add('dam-'+key,'box',mat,p,new Vector3(...size),yaw,pitch);
    if(spill){
      box('deck',concrete,at(.5,0,y-.1),[length,.2,width]);
      box('sill',concrete,at(.5,0,y-2.9),[length,3.2,width*.8]);
      const piers=Math.max(1,Math.round(length/3.2));
      for(let k=0;k<=piers;k++)box('pier',concrete,at(k/piers,0,y-2.1),[.45,4,width+1.2]);
      // Water sheet over the sill towards the lower channel, on either footprint winding.
      const side=nx>0?1:-1;
      box('foam',foam,at(.5,side*(width/2+.35),y-2.05),[length-.3,1.5,.12]);
    }else box('wall',concrete,at(.5,0,y-2.4),[length+.05,4.8,width]);
    for(const side of [-1,1]){
      const d=side*(width/2-.08),posts=Math.max(1,Math.round(length/2));
      for(let k=0;k<=posts;k++)box('post',steel,at(k/posts,d,y+.52),[.05,1.05,.05]);
      for(const h of [.5,1.03])box('bar',steel,at(.5,d,y+h),[length,.045,.045]);
      const e=.06,strip=(t:number,o:number):Point=>[a[0]+(b[0]-a[0])*t+nx*(d+o),a[1]+(b[1]-a[1])*t+nz*(d+o)];
      collision.colliders.push({id:`${w.id}-rail-${i}-${side}`,polygon:[strip(0,-e),strip(1,-e),strip(1,e),strip(0,e)],bottom:y-4,top:y+1.05});
    }
  }
}

/** One straight plank deck on piles, with railings and a light roof where recorded. */
function renderPier(scene:Scene,w:WaterBody,batches:Batches){
  const y=sceneLevel(w.level!),width=w.width!,[a,b]=w.points,length=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
  const wood=plain(scene,'pier-wood'+(w.color??''),w.color??'#8d7a62'),pile=plain(scene,'pier-pile','#5f584e'),nx=-(b[1]-a[1])/length,nz=(b[0]-a[0])/length;
  const at=(s:number,d:number,h:number)=>new Vector3(a[0]+(b[0]-a[0])*s/length+nx*d,h,a[1]+(b[1]-a[1])*s/length+nz*d);
  const box=(key:string,mat:StandardMaterial,p:Vector3,size:[number,number,number],pitch=0)=>batches.add('pier-'+key,'box',mat,p,new Vector3(...size),yaw,pitch);
  const planks=Math.max(1,Math.round(length/.2));
  for(let i=0;i<planks;i++)box('plank',wood,at((i+.5)/planks*length,0,y-.025-(i%3)*.004),[length/planks-.018,.05,width]);
  for(const d of [-1,1])box('beam',pile,at(length/2,d*(width/2-.16),y-.14),[length,.17,.12]);
  const bays=Math.max(1,Math.round(length/2.6)),rail=w.rails??'',edges:[string,[number,number],[number,number]][]=[
    ['L',[0,width/2-.04],[length,width/2-.04]],['R',[0,.04-width/2],[length,.04-width/2]],['S',[.04,-width/2],[.04,width/2]],['E',[length-.04,-width/2],[length-.04,width/2]]];
  for(let i=0;i<=bays;i++)for(const d of [-1,1])box('pile',pile,at(Math.min(length-.1,Math.max(.1,i/bays*length)),d*(width/2-.16),y-1.1),[.14,2,.14]);
  for(const [side,[s0,d0],[s1,d1]] of edges)if(rail.includes(side)){
    const span=Math.hypot(s1-s0,d1-d0),posts=Math.max(1,Math.round(span/1.9)),along=side==='L'||side==='R';
    for(let k=0;k<=posts;k++)box('post',wood,at(s0+(s1-s0)*k/posts,d0+(d1-d0)*k/posts,y+.5),[.07,1,.07]);
    for(const h of [.52,.98])box('rail',wood,at((s0+s1)/2,(d0+d1)/2,y+h),along?[span,.09,.04]:[.04,.09,span]);
  }
  if(w.roof){
    const top=plain(scene,'pier-roof'+w.roof.color,w.roof.color),h=w.roof.height,bays=Math.max(1,Math.round(length/4));
    for(let i=0;i<=bays;i++)for(const d of [-1,1])box('column',pile,at(.2+(length-.4)*i/bays,d*(width/2-.2),y+h/2),[.11,h,.11]);
    box('roof',top,at(length/2,0,y+h+.05),[length+.7,.1,width+.7]);
  }
}
/** The lagged pipe hangs above the water on low frames and goes down into either bank. */
function renderPipe(scene:Scene,w:WaterBody,batches:Batches,collision:CollisionWorld){
  const y=sceneLevel(w.level!),d=w.width!,steel=plain(scene,'pond-pipe','#8b8074'),frame=plain(scene,'pier-pile','#5f584e');
  for(let i=1;i<w.points.length;i++){
    const [a,b]=[w.points[i-1],w.points[i]],length=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),supports=Math.max(1,Math.round(length/7));
    // Two crossed boxes read as an eight-sided pipe and stay in the shared batch.
    batches.add('pond-pipe','box',steel,new Vector3((a[0]+b[0])/2,y,(a[1]+b[1])/2),new Vector3(length+d*.6,d*.92,d*.6),yaw);
    batches.add('pond-pipe','box',steel,new Vector3((a[0]+b[0])/2,y,(a[1]+b[1])/2),new Vector3(length+d*.6,d*.6,d*.92),yaw);
    for(let k=0;k<=supports;k++){
      const x=a[0]+(b[0]-a[0])*k/supports,z=a[1]+(b[1]-a[1])*k/supports,foot=Math.min(y-.5,terrainHeight(x,z)-.2);
      batches.add('pond-pipe-frame','box',frame,new Vector3(x,(y+foot)/2-d/2,z),new Vector3(.12,y-foot,.5),yaw);
    }
    const nx=-(b[1]-a[1])/length*d/2,nz=(b[0]-a[0])/length*d/2;
    collision.colliders.push({id:w.id+'-'+i,polygon:[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],bottom:y-1.5,top:y+d});
  }
  for(const p of [w.points[0],w.points[w.points.length-1]]){
    const g=terrainHeight(...p)-.3;if(y>g)batches.add('pond-pipe','box',steel,new Vector3(p[0],(y+g)/2,p[1]),new Vector3(d*.86,y-g+d*.4,d*.86));
  }
}

/** Still pond water: a dark sheet with faint wind streaks, repeated every 14 m. */
function riverMaterial(scene:Scene){
  const known=scene.getMaterialByName('river-water') as StandardMaterial|null;if(known)return known;
  const m=plain(scene,'river-water','#ffffff'),t=new DynamicTexture('river-ripples',256,scene,true),c=t.getContext() as CanvasRenderingContext2D,r=seeded(301);
  c.fillStyle='#4a6058';c.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){
    const x=r()*256,y=r()*256,w=8+r()*34,h=1+r()*2;c.fillStyle=r()>.45?`rgba(190,212,214,${.03+r()*.06})`:`rgba(18,34,30,${.04+r()*.08})`;
    for(const dx of [0,-256])for(const dy of [0,-256]){c.beginPath();c.ellipse(x+dx,y+dy,w/2,h,.12,0,Math.PI*2);c.fill();}
  }
  t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;t.update(false);m.diffuseTexture=t;m.specularColor.set(.3,.33,.33);m.specularPower=90;
  return m;
}

/** Returns walkable tops: the weir, the piers and the footbridge. */
export function renderWater(scene:Scene,items:WaterBody[],year:Year,batches:Batches,collision:CollisionWorld,meshes:Mesh[]):GroundStrip[]{
  const tops:GroundStrip[]=[];
  for(const w of items){
    if(w.kind==='dam'){renderDam(scene,w,batches,collision);tops.push(...damDeck(w));continue;}
    if(w.kind==='pier'){renderPier(scene,w,batches);tops.push(...damDeck(w));continue;}
    if(w.kind==='pipe'){renderPipe(scene,w,batches,collision);continue;}
    const {positions,indices}=waterGeometry(w),mesh=new Mesh('water-'+w.id,scene),data=new VertexData();
    data.positions=positions;data.indices=indices;data.normals=positions.map((_,i)=>i%3===1?1:0);
    data.uvs=Array.from({length:positions.length/3*2},(_,i)=>positions[Math.floor(i/2)*3+(i%2)*2]/14);
    data.applyToMesh(mesh);mesh.material=riverMaterial(scene);mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();meshes.push(mesh);
    collision.colliders.push(...waterColliders(w,year));
  }
  return tops;
}
