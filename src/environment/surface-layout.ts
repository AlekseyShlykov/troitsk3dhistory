import type {Point} from '../world/types';
import {stripHeight,type GroundStrip} from './surfaces';

const EPS=1e-7;
const area=(p:Point[])=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
const bounds=(p:Point[])=>[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))];
const ring=(q:GroundStrip):Point[]=>q.points[2][0]===q.points[3][0]&&q.points[2][1]===q.points[3][1]?q.points.slice(0,3):[q.points[0],q.points[1],q.points[3],q.points[2]];
const overlaps=(a:number[],b:number[])=>Math.min(a[2],b[2])-Math.max(a[0],b[0])>EPS&&Math.min(a[3],b[3])-Math.max(a[1],b[1])>EPS;
/** Offset bands at tight bends can fold. Their rendered shape is the union
 * of the original two triangles; a convex mask must use that same union. */
function convex(q:GroundStrip){
 const p=ring(q);let sign=0;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length],v=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(v)<=EPS)continue;if(sign&&sign*v<0)return false;sign=Math.sign(v);}
 return true;
}
function triangles(q:GroundStrip):GroundStrip[]{
 return [[0,2,1],[1,2,3]].map(ids=>{const points=[...ids,ids[2]].map(i=>q.points[i]);return {...q,points,heights:[...ids,ids[2]].map(i=>q.heights[i]),bounds:bounds(points)};}).filter(q=>Math.abs(area(q.points.slice(0,3)))>EPS);
}
/** Bounding boxes of parallel diagonal strips overlap even when their polygons
 * do not. Reject those pairs before subtraction creates needless fragments. */
function intersects(a:Point[],b:Point[]){
 const separated=(p:Point[],q:Point[])=>{
  const sign=area(p)>=0?1:-1;
  for(let i=0;i<p.length;i++){
   const c=p[i],d=p[(i+1)%p.length],dx=d[0]-c[0],dz=d[1]-c[1];
   if(Math.abs(dx)+Math.abs(dz)<EPS)continue;
   if(q.every(v=>sign*(dx*(v[1]-c[1])-dz*(v[0]-c[0]))<=0))return true;
  }
  return false;
 };
 return !separated(a,b)&&!separated(b,a);
}
function half(p:Point[],a:Point,b:Point,sign:number,inside:boolean):Point[]{
 if(p.length<3)return [];
 const side=(p:Point)=>sign*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]));
 const out:Point[]=[];
 for(let i=0;i<p.length;i++){
  const c=p[i],d=p[(i+1)%p.length],u=side(c),v=side(d),cu=inside?u>=-EPS:u<=EPS,cv=inside?v>=-EPS:v<=EPS;
  if(cu)out.push(c);
  if(cu!==cv){const t=Math.max(0,Math.min(1,u/(u-v)));out.push([c[0]+(d[0]-c[0])*t,c[1]+(d[1]-c[1])*t]);}
 }
 return out.filter((p,i)=>!i||Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1])>EPS);
}
/** Convex subtraction produces disjoint convex fragments. Boundary-only
 * intersections have zero area and never remove an adjacent road segment. */
export function subtractSurface(subject:Point[],clip:Point[]):Point[][]{
 const sign=area(clip)>=0?1:-1,out:Point[][]=[];let remaining=subject;
 for(let i=0;i<clip.length&&remaining.length>=3;i++){
  const a=clip[i],b=clip[(i+1)%clip.length],outside=half(remaining,a,b,sign,false);
  if(outside.length>=3&&Math.abs(area(outside))>EPS)out.push(outside);
  remaining=half(remaining,a,b,sign,true);
 }
 return out;
}
/** Split a strip at a hard terrain boundary, retaining its interpolated values.
 * Used for soil lift values before resampling the two separate ground levels. */
export function splitSurfaceAtLine(q:GroundStrip,a:Point,b:Point):GroundStrip[]{
 const polygon=ring(q),side=(p:Point)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 if(!polygon.some(p=>side(p)>EPS)||!polygon.some(p=>side(p)<-EPS))return [q];
 const result:GroundStrip[]=[];
 for(const inside of [true,false]){
  const p=half(polygon,a,b,1,inside);
  for(let i=1;i+1<p.length;i++){
   const points=[p[0],p[i],p[i+1],p[i+1]];if(Math.abs(area(points.slice(0,3)))<=EPS)continue;
   result.push({...q,points,heights:points.map(p=>stripHeight(q,...p)??q.heights[0]),bounds:bounds(points)});
  }
 }
 return result;
}
function inside(p:Point[],x:number,z:number){
 const sign=area(p)>=0?1:-1;
 return p.every((a,i)=>{const b=p[(i+1)%p.length];return sign*((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]))>=-EPS;});
}
/** Broad phase is shared by road overlap resolution and terrain grass holes. */
export class SurfaceMask {
 private cell=12;private buckets=new Map<string,{p:Point[];b:number[];priority:number;q:GroundStrip}[]>();
 add(q:GroundStrip,priority=Infinity){if(!convex(q)){for(const tri of triangles(q))this.add(tri,priority);return;}const p=ring(q),b=q.bounds,item={p,b,priority,q};this.each(b,key=>{if(!this.buckets.has(key))this.buckets.set(key,[]);this.buckets.get(key)!.push(item);});}
 /** Grade a clipped approach into the nearest edge of a drive, including
  * newly created vertices at oblique crossings. Both rendering and collision
  * use the same height. A bucket query keeps the work local to junctions. */
 grade(q:GroundStrip,run=1.45):GroundStrip{
  const heights=q.points.map(([x,z],k)=>{
   let best=run*run,h=q.heights[k];
   this.each([x-run,z-run,x+run,z+run],key=>{
    for(const {p,b,q:road} of this.buckets.get(key)??[]){
     if(x<b[0]-run||x>b[2]+run||z<b[1]-run||z>b[3]+run)continue;
     for(let i=0;i<p.length;i++){
      const a=p[i],c=p[(i+1)%p.length],u=c[0]-a[0],v=c[1]-a[1];
      const t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)));
      const px=a[0]+t*u,pz=a[1]+t*v,d=(px-x)**2+(pz-z)**2;
      if(d>=best)continue;
      const y=stripHeight(road,px,pz);
      if(y!==null){best=d;h=y;}
     }
    }
   });
   const t=Math.sqrt(best)/run;
   return h+(q.heights[k]-h)*t;
  });
  return {...q,heights};
 }
 /** When turf is higher than the neighbouring path, close its exposed
  * cross section. Clipping creates T-junctions, so match overlapping
  * intervals on the same line, not just identical pairs of vertices. */
 needsBank(a:Point,b:Point,h0:number,h1:number){
  const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
  if(l2<1e-14)return false;
  const x0=Math.min(a[0],b[0])-EPS,x1=Math.max(a[0],b[0])+EPS;
  const z0=Math.min(a[1],b[1])-EPS,z1=Math.max(a[1],b[1])+EPS;
  const tol=EPS*Math.sqrt(l2);
  for(let x=Math.floor(x0/this.cell);x<=Math.floor(x1/this.cell);x++)for(let z=Math.floor(z0/this.cell);z<=Math.floor(z1/this.cell);z++){
   const bucket=this.buckets.get(x+':'+z);
   if(!bucket)continue;
   for(const mask of bucket){
    const r=mask.b;
    if(x0>r[2]||x1<r[0]||z0>r[3]||z1<r[1])continue;
    const p=mask.p;
    for(let i=0;i<p.length;i++){
     const c=p[i],d=p[(i+1)%p.length];
     if(Math.abs((c[0]-a[0])*dz-(c[1]-a[1])*dx)>tol||Math.abs((d[0]-a[0])*dz-(d[1]-a[1])*dx)>tol)continue;
     const u=((c[0]-a[0])*dx+(c[1]-a[1])*dz)/l2,v=((d[0]-a[0])*dx+(d[1]-a[1])*dz)/l2;
     const lo=Math.max(0,Math.min(u,v)),hi=Math.min(1,Math.max(u,v));
     if(hi-lo<=EPS)continue;
     for(const t of [lo,hi]){
      const h=stripHeight(mask.q,a[0]+t*dx,a[1]+t*dz);
      if(h===null||h<h0+(h1-h0)*t+EPS)return true;
     }
    }
   }
  }
  return false;
 }
 private each(b:number[],fn:(key:string)=>void){for(let x=Math.floor(b[0]/this.cell);x<=Math.floor(b[2]/this.cell);x++)for(let z=Math.floor(b[1]/this.cell);z<=Math.floor(b[3]/this.cell);z++)fn(x+':'+z);}
 /** Whether any of the surfaces lies at this place. */
 covers([x,z]:Point){
  const c=this.cell;
  return !!this.buckets.get(Math.floor(x/c)+':'+Math.floor(z/c))?.some(({p,b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&inside(p,x,z));
 }
 cut(q:GroundStrip,abovePriority=-Infinity):GroundStrip[]{
  if(!convex(q))return triangles(q).flatMap(tri=>this.cut(tri,abovePriority));
  const original=ring(q),seen=new Set<object>();let pieces=[{p:original,b:q.bounds}],changed=false;
  this.each(q.bounds,key=>{for(const mask of this.buckets.get(key)??[]){
   if(!pieces.length)return;
   if(mask.priority<=abovePriority||seen.has(mask)||!overlaps(q.bounds,mask.b))continue;seen.add(mask);
   pieces=pieces.flatMap(piece=>{
    if(!overlaps(piece.b,mask.b)||!intersects(piece.p,mask.p))return [piece];
    changed=true;return subtractSurface(piece.p,mask.p).map(p=>({p,b:bounds(p)}));
   });
  }});
  if(!changed)return [q];
  const result:GroundStrip[]=[];
  const planes=[[0,2,1],[1,2,3]].map(ids=>{
   const [a,b,c]=ids.map(i=>q.points[i]);
   return {a,b,c,ids,den:(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])};
  });
  const height=(p:Point)=>{
   for(const {a,b,c,ids,den} of planes){
    if(Math.abs(den)<EPS)continue;
    const u=((b[1]-c[1])*(p[0]-c[0])+(c[0]-b[0])*(p[1]-c[1]))/den,v=((c[1]-a[1])*(p[0]-c[0])+(a[0]-c[0])*(p[1]-c[1]))/den,w=1-u-v;
    if(Math.min(u,v,w)>-1e-5)return u*q.heights[ids[0]]+v*q.heights[ids[1]]+w*q.heights[ids[2]];
   }
   return q.heights[0];
  };
  // Split the input diagonal first: interpolation stays identical to the
  // original mesh even where a new clip vertex crosses a sloping quad.
  for(const {p} of pieces)for(const tri of [[0,2,1],[1,2,3]]){
   const t=tri.map(i=>q.points[i]);if(Math.abs(area(t))<EPS)continue;
   let clipped=p;const sign=area(t)>=0?1:-1;for(let i=0;i<3;i++)clipped=half(clipped,t[i],t[(i+1)%3],sign,true);
   for(let i=1;i+1<clipped.length;i++){const points=[clipped[0],clipped[i],clipped[i+1],clipped[i+1]];if(Math.abs(area(points.slice(0,3)))<=EPS)continue;result.push({...q,points,heights:points.map(height),bounds:bounds(points)});}
  }
  return result;
 }
}
export interface SurfaceLayer<T>{id:string;quads:GroundStrip[];material:T;priority:number;solid?:boolean}
/** One visible material at every X/Z location. Raised kerbs/sidewalks win;
 * grass grading yields to routes. Grounding consumes these same fragments. */
export function resolveSurfaces<T>(layers:SurfaceLayer<T>[]){
 const mask=new SurfaceMask(),out:SurfaceLayer<T>[]=[];
 for(const layer of [...layers].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id))){
  const quads:GroundStrip[]=[];
  for(const q of layer.quads){quads.push(...mask.cut(q));mask.add(q);}
  out.push({...layer,quads});
 }
 return {layers:out,mask};
}
