import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Scene } from '@babylonjs/core/scene';
import earcut from 'earcut';
import { outwardNormal } from '../world/math';
import type { Building, Year } from '../world/types';
import { buildingDatum } from './profile';
import { finishMaterial, siteGeometry, type SiteFinish, type SiteGeometry, type SiteModel, type SitePart } from './site-model';

type Range=[number,number];
/** Address model whose parts may differ by era (unlike siteModel, which keeps
 * one geometry for every era). Each part is drawn only in its listed eras. */
export type EraPart=(SitePart|
  /** Extruded ornamental silhouette in the facade's (s,y) plane. */
  {kind:'profile-wall';edge:number;outline:[number,number][];d:Range;mat:string;solid?:boolean}|
  {kind:'disc';edge:number;s:number;y:number;r:number;depth:number;d0?:number;mat:string;rim?:string}|
  /** Round tapered shaft (chimney, tank): rings of radius r[0] at y[0] and r[1] at y[1]. */
  {kind:'stack';edge:number;s:number;d:number;y:Range;r:Range;mat:string;cap?:'flat'|'open';segments?:number;solid?:boolean}|
  /** Two-pitch roof with its ridge along s (gable ends at s[0] and s[1]). */
  {kind:'gable';edge:number;s:Range;d:Range;y:number;rise:number;overhang:number;mat:string;solid?:boolean}|
  {kind:'hip';edge:number;s:Range;d:Range;y:number;rise:number;overhang:number;mat:string;solid?:boolean}|
  {kind:'arch-wall';edge:number;at:number;thickness:number;d:Range;y:Range;arch:{d:Range;spring:number};mat:string})&{eras?:number[];duringConstruction?:boolean;
    /** Copies on a regular grid: storeys (dy) and bays (ds), so a tall facade stays a short record. */
    repeat?:{count:number;dy?:number;ds?:number}[]};
export interface EraModel extends Omit<SiteModel,'parts'> {parts:EraPart[]}

export const eraModelOf=(b:Building)=>b.eraModel?.value as EraModel|undefined;
const BASE_KINDS=new Set(['box','stairs','ramp','rail','beam','hole-wall','band','pane','column']);

const REPEATABLE=new Set(['box','pane','column','stack','disc','rail']);
const moved=(v:number|Range,by:number):number|Range=>typeof v==='number'?v+by:[v[0]+by,v[1]+by];
/** Expand grid copies before any geometry, colliders or walkable tops are made. */
export function expandParts(parts:EraPart[]):EraPart[]{
  return parts.flatMap(part=>{
    if(!part.repeat)return [part];
    if(!REPEATABLE.has(part.kind))throw new Error('Cannot repeat '+part.kind);
    const {repeat,...one}=part;let copies=[one as EraPart];
    for(const {count,dy=0,ds=0} of repeat)copies=copies.flatMap(p=>Array.from({length:count},(_,k)=>{
      if(p.kind==='rail')return {...p,points:p.points.map(([s,d,y])=>[s+k*ds,d,typeof y==='number'?y+k*dy:y])} as EraPart;
      const q={...p} as EraPart&{s:number|Range;y?:number|Range;top?:number;d:number|Range};
      q.s=moved(q.s,k*ds);if(q.y!==undefined)q.y=moved(q.y,k*dy);
      return q as EraPart;
    }));
    return copies;
  });
}

/** Geometry for one displayed year; parts without `eras` appear in every year. */
export function eraGeometry(b:Building,year:Year,construction=false):SiteGeometry|undefined{
  const model=eraModelOf(b);if(!model)return;
  const parts=expandParts(model.parts.filter(p=>(!construction||p.duringConstruction)&&(!p.eras||p.eras.includes(year))));
  if(!parts.length&&construction)return;
  const base=parts.filter(p=>BASE_KINDS.has(p.kind)) as SitePart[];
  const g=siteGeometry({...b,siteModel:{value:{...model,parts:base},confidence:'inferred',evidence:[]}})!;
  const datum=buildingDatum(b).base;
  const buf=(mat:string)=>{let v=g.buffers.get(mat);if(!v){v={p:[],n:[],uv:[],i:[]};g.buffers.set(mat,v);}return v;};
  const tri=(mat:string,a:number[],b:number[],c:number[],uv:number[]=[0,0,1,0,0,1])=>{
    const v=buf(mat),o=v.p.length/3,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;n=n.map(x=>x/l);
    v.p.push(...a,...b,...c);v.n.push(...n,...n,...n);v.uv.push(...uv);v.i.push(o,o+1,o+2);
  };
  for(const part of parts){
    if(BASE_KINDS.has(part.kind))continue;
    const pts=b.footprint,a=pts[part.edge],q=pts[(part.edge+1)%pts.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),dx=(q[0]-a[0])/L,dz=(q[1]-a[1])/L,[nx,nz]=outwardNormal(pts,part.edge);
    const at=(s:number,d:number,y:number)=>[a[0]+dx*s+nx*d,datum+y,a[1]+dz*s+nz*d];
    if(part.kind==='profile-wall'){
      const polygon=part.outline,indices=earcut(polygon.flat()),area=polygon.reduce((v,p,i)=>v+p[0]*polygon[(i+1)%polygon.length][1]-polygon[(i+1)%polygon.length][0]*p[1],0);
      for(const side of [0,1])for(let k=0;k<indices.length;k+=3){
        const [a,b,c]=indices.slice(k,k+3).map(i=>at(polygon[i][0],part.d[side],polygon[i][1]));
        const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
        const facing=(u[1]*v[2]-u[2]*v[1])*nx+(u[0]*v[1]-u[1]*v[0])*nz;
        if(facing*(side?1:-1)>=0)tri(part.mat,a,b,c);else tri(part.mat,a,c,b);
      }
      for(let k=0;k<polygon.length;k++){
        const a=polygon[k],c=polygon[(k+1)%polygon.length],A=at(a[0],part.d[0],a[1]),B=at(c[0],part.d[0],c[1]),C=at(c[0],part.d[1],c[1]),D=at(a[0],part.d[1],a[1]);
        // Outward side normals depend on both polygon and footprint winding.
        const sign=area>0?1:-1,ns=(c[1]-a[1])*sign,ny=-(c[0]-a[0])*sign,u=B.map((v,i)=>v-A[i]),v=C.map((v,i)=>v-A[i]);
        const facing=(u[1]*v[2]-u[2]*v[1])*ns*dx+(u[2]*v[0]-u[0]*v[2])*ny+(u[0]*v[1]-u[1]*v[0])*ns*dz;
        if(facing>=0){tri(part.mat,A,B,C);tri(part.mat,A,C,D);}else{tri(part.mat,A,C,B);tri(part.mat,A,D,C);}
      }
      if(part.solid){
        const s0=Math.min(...polygon.map(p=>p[0])),s1=Math.max(...polygon.map(p=>p[0]));
        g.colliders.push({id:`${b.id}-era-profile-${part.edge}-${s0}`,polygon:[at(s0,part.d[0],0),at(s1,part.d[0],0),at(s1,part.d[1],0),at(s0,part.d[1],0)].map(p=>[p[0],p[2]]),bottom:datum+Math.min(...polygon.map(p=>p[1])),top:datum+Math.max(...polygon.map(p=>p[1]))});
      }
    }else if(part.kind==='disc'){
      // Round relief/window panel standing proud of its wall plane d0 (front face + edge band).
      const n=32,z0=part.d0??0,z1=z0+part.depth,ring=Array.from({length:n},(_,k)=>[part.s+Math.cos(k/n*Math.PI*2)*part.r,part.y+Math.sin(k/n*Math.PI*2)*part.r]);
      for(let k=0;k<n;k++){
        const [s0,y0]=ring[k],[s1,y1]=ring[(k+1)%n];
        tri(part.mat,at(part.s,z1,part.y),at(s1,z1,y1),at(s0,z1,y0),[.5,.5,.5+(s1-part.s)/part.r/2,.5+(y1-part.y)/part.r/2,.5+(s0-part.s)/part.r/2,.5+(y0-part.y)/part.r/2]);
        const rim=part.rim??part.mat;tri(rim,at(s0,z0,y0),at(s1,z0,y1),at(s1,z1,y1));tri(rim,at(s0,z0,y0),at(s1,z1,y1),at(s0,z1,y0));
      }
    }else if(part.kind==='stack'){
      const n=part.segments??24,[y0,y1]=part.y,[r0,r1]=part.r,c0=at(part.s,part.d,0),ring=(r:number,y:number)=>Array.from({length:n+1},(_,k)=>{const t=k/n*Math.PI*2;return [c0[0]+Math.cos(t)*r,datum+y,c0[2]+Math.sin(t)*r];});
      const lo=ring(r0,y0),hi=ring(r1,y1),C=2*Math.PI*Math.max(r0,r1);
      for(let k=0;k<n;k++){const u0=k/n*C,u1=(k+1)/n*C;
        tri(part.mat,lo[k],hi[k+1],lo[k+1],[u0,y0,u1,y1,u1,y0]);tri(part.mat,lo[k],hi[k],hi[k+1],[u0,y0,u0,y1,u1,y1]);}
      if(part.cap==='flat'){const top=[c0[0],datum+y1,c0[2]];for(let k=0;k<n;k++)tri(part.mat,top,hi[k+1],hi[k]);}
      if(part.cap==='open'){const inner=ring(r1*.82,y1),pit=ring(r1*.82,y1-1.5);
        for(let k=0;k<n;k++){tri(part.mat,hi[k],inner[k+1],hi[k+1]);tri(part.mat,hi[k],inner[k],inner[k+1]);
          tri(part.mat,inner[k],pit[k+1],inner[k+1]);tri(part.mat,inner[k],pit[k],pit[k+1]);}}
      if(part.solid){const r=Math.max(r0,r1),m=12;g.colliders.push({id:`${b.id}-era-stack-${part.s}-${part.d}-${y0}`,polygon:Array.from({length:m},(_,k)=>[c0[0]+Math.cos(k/m*Math.PI*2)*r,c0[2]+Math.sin(k/m*Math.PI*2)*r]),bottom:datum+y0,top:datum+y1});}
    }else if(part.kind==='gable'){
      const o=part.overhang,[s0,s1]=[Math.min(...part.s)-o,Math.max(...part.s)+o],[d0,d1]=[Math.min(...part.d)-o,Math.max(...part.d)+o],dm=(d0+d1)/2,top=part.y+part.rise;
      const A=at(s0,d0,part.y),B=at(s1,d0,part.y),C=at(s1,d1,part.y),D=at(s0,d1,part.y),R0=at(s0,dm,top),R1=at(s1,dm,top);
      const both=(a:number[],b:number[],c:number[])=>{const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);if(up>=0){tri(part.mat,a,b,c);tri(part.mat,a,c,b);}else{tri(part.mat,a,c,b);tri(part.mat,a,b,c);}};
      both(A,B,R1);both(A,R1,R0);both(D,R0,R1);both(D,R1,C);
      if(part.solid)g.colliders.push({id:`${b.id}-era-gable-${part.edge}-${part.s[0]}`,polygon:[A,B,C,D].map(p=>[p[0],p[2]]),bottom:datum+part.y,top:datum+top});
    }else if(part.kind==='hip'){
      // Hipped lantern roof: four sloping planes to a short ridge.
      const [s0,s1]=[Math.min(...part.s)-part.overhang,Math.max(...part.s)+part.overhang],[d0,d1]=[Math.min(...part.d)-part.overhang,Math.max(...part.d)+part.overhang];
      const ws=s1-s0,wd=d1-d0,inset=Math.min(ws,wd)/2*.85,top=part.y+part.rise;
      const r0=ws>=wd?[s0+inset,(d0+d1)/2]:[(s0+s1)/2,d0+inset],r1=ws>=wd?[s1-inset,(d0+d1)/2]:[(s0+s1)/2,d1-inset];
      const c=[at(s0,d0,part.y),at(s1,d0,part.y),at(s1,d1,part.y),at(s0,d1,part.y)],ra=at(r0[0],r0[1],top),rb=at(r1[0],r1[1],top);
      const near=(p:number[])=>Math.hypot(p[0]-ra[0],p[2]-ra[2])<Math.hypot(p[0]-rb[0],p[2]-rb[2])?ra:rb;
      const roofTri=(a:number[],b:number[],c:number[])=>{
        const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
        if(up>=0)tri(part.mat,a,b,c);else tri(part.mat,a,c,b);
      };
      for(let k=0;k<4;k++){const p=c[k],r=c[(k+1)%4],m=near(p),o=near(r);roofTri(p,o,r);if(m!==o)roofTri(p,m,o);}
      for(let k=0;k<4;k++)tri(part.mat,c[(k+1)%4],c[k],at((s0+s1)/2,(d0+d1)/2,part.y));
      if(part.solid)g.colliders.push({id:`${b.id}-era-roof-${part.edge}-${part.s[0]}`,polygon:c.map(p=>[p[0],p[2]]),bottom:datum+part.y,top:datum+top});
    }else if(part.kind==='arch-wall'){
      // Brick bridge/screen in the plane s=at with a true semicircular arch opening.
      const [d0,d1]=part.d,[y0,y1]=part.y,[a0,a1]=part.arch.d,rad=(a1-a0)/2,cd=(a0+a1)/2,spring=part.arch.spring,seg=20;
      const opening:number[][]=[[a0,y0],...Array.from({length:seg+1},(_,k)=>[cd-Math.cos(k/seg*Math.PI)*rad,spring+Math.sin(k/seg*Math.PI)*rad]),[a1,y0]];
      const outline=[[d0,y0],[a0,y0],...opening.slice(1,-1),[a1,y0],[d1,y0],[d1,y1],[d0,y1]];
      const idx=earcut(outline.flat());
      for(const side of [-1,1]){const s=part.at+side*part.thickness/2;for(let k=0;k<idx.length;k+=3){const [p,r,t]=[outline[idx[k]],outline[idx[k+1]],outline[idx[k+2]]];
        const P=at(s,p[0],p[1]),R=at(s,r[0],r[1]),T=at(s,t[0],t[1]);side>0?tri(part.mat,P,R,T,[p[0],p[1],r[0],r[1],t[0],t[1]]):tri(part.mat,P,T,R,[p[0],p[1],t[0],t[1],r[0],r[1]]);}}
      for(let k=0;k<outline.length;k++){const p=outline[k],r=outline[(k+1)%outline.length],h=part.thickness/2;
        const A=at(part.at-h,p[0],p[1]),B=at(part.at+h,p[0],p[1]),C=at(part.at+h,r[0],r[1]),D=at(part.at-h,r[0],r[1]);tri(part.mat,A,B,C);tri(part.mat,A,C,D);}
      const h=part.thickness/2,cs=(s:number,d:number)=>[a[0]+dx*s+nx*d,a[1]+dz*s+nz*d] as [number,number];
      for(const [e0,e1] of [[d0,a0],[a1,d1]])g.colliders.push({id:`${b.id}-era-arch-${part.at}-${e0}`,polygon:[cs(part.at-h,e0),cs(part.at+h,e0),cs(part.at+h,e1),cs(part.at-h,e1)],bottom:datum+y0,top:datum+y1});
    }
  }
  return g;
}

/** Era palette: the displayed year when authored, else the nearest later one. */
export function eraPalette(model:EraModel,year:Year){
  const keys=Object.keys(model.palettes).map(Number).sort((x,y)=>x-y);
  const key=keys.find(k=>k>=year)??keys.at(-1)!;return model.palettes[String(key)];
}

interface Buffer {p:number[];n:number[];uv:number[];i:number[]}
/** Every quad is a bar or an edge no wider than this. */
const THIN=.14;
export const thinParts=(g:Buffer)=>{
  if(g.p.length%12)return false;
  const side=(a:number,b:number)=>Math.hypot(g.p[a]-g.p[b],g.p[a+1]-g.p[b+1],g.p[a+2]-g.p[b+2]);
  for(let k=0;k<g.p.length;k+=12)if(Math.min(side(k,k+3),side(k+3,k+6))>THIN)return false;
  return true;
};
/** One mesh per surface pattern: plain paint, metal and concrete of one house differ only in
 * tint, so they share a white canvas and carry the tint in the vertices. Each separate mesh
 * costs a draw call, and those, not triangles, limit the frame rate. */
export function eraBatches(geometry:SiteGeometry,palette:Record<string,SiteFinish>,label:string){
  const out=new Map<string,{finish:SiteFinish;name:string;thin:boolean;g:Buffer&{c?:number[]}}>();
  for(const [key,g] of geometry.buffers){
    const finish=palette[key] as SiteFinish|undefined;if(!finish)throw new Error(`Era palette lacks ${key} for ${label}`);
    const thin=thinParts(g),plain=['paint','metal','concrete'].includes(finish.finish)&&Object.keys(finish).every(k=>k==='finish'||k==='color');
    if(!plain){out.set(key,{finish,name:key,thin,g});continue;}
    const name=finish.finish+(thin?'-thin':''),group='plain '+name;
    if(!out.has(group))out.set(group,{finish:{finish:finish.finish,color:'#ffffff'},name,thin,g:{p:[],n:[],uv:[],i:[],c:[]}});
    const to=out.get(group)!.g,start=to.p.length/3,tint=Color3.FromHexString(finish.color);
    // Loops, not push(...): a facade easily exceeds the argument limit.
    for(const v of g.p)to.p.push(v);for(const v of g.n)to.n.push(v);for(const v of g.uv)to.uv.push(v);for(const v of g.i)to.i.push(start+v);
    for(let k=0;k<g.p.length;k+=3)to.c!.push(tint.r,tint.g,tint.b,1);
  }
  return [...out.values()];
}

export function renderEraModel(scene:Scene,b:Building,year:Year,meshes:Mesh[],construction=false){
  const model=eraModelOf(b),geometry=eraGeometry(b,year,construction);if(!model||!geometry)return;
  const palette=eraPalette(model,year);
  for(const {finish,name,g,thin} of eraBatches(geometry,palette,b.id+' '+year)){
    // Identical finishes can share a canvas and GPU texture across the whole
    // scene. Include the complete recipe so dated signs and tints stay distinct.
    const recipe='era-finish-'+JSON.stringify(finish);
    const mat=scene.getMaterialByName(recipe) as StandardMaterial|null??finishMaterial(scene,recipe,finish);
    const mesh=new Mesh(`era-${b.id}-${name}`,scene),vd=new VertexData();
    vd.positions=g.p;vd.normals=g.n;vd.uvs=g.uv;vd.indices=g.i;if(g.c)vd.colors=g.c;vd.applyToMesh(mesh);
    mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=['concrete','stone','grating'].includes(finish.finish);mesh.metadata={buildingId:b.id,eraModel:model.basis};mesh.freezeWorldMatrix();meshes.push(mesh);
    // Same cut-off as the other window trim: at 170 m these bars are under half a pixel wide.
    if(thin)mesh.addLODLevel(170+mesh.getBoundingInfo().boundingSphere.radiusWorld,null);
  }
  return geometry;
}
