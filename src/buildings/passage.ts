import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Batches } from '../environment/batch';
import type { Building, Point } from '../world/types';

/** Through-passage at ground level: a strip from `from` (outside one face) to
 * `to` (outside the opposite face), `width` wide and `height` above the base. */
export interface Passage {from:Point;to:Point;width:number;height:number;canopy?:boolean;gasPipe?:boolean}

export const passageOf=(b:Building)=>b.passage?.value as Passage|undefined;

function frame(p:Passage){
  const dx=p.to[0]-p.from[0],dz=p.to[1]-p.from[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;
  return {L,ux,uz,nx:-uz,nz:ux,half:p.width/2,along:(q:Point)=>(q[0]-p.from[0])*ux+(q[1]-p.from[1])*uz,side:(q:Point)=>(q[0]-p.from[0])*-uz+(q[1]-p.from[1])*ux};
}

/** Fraction interval [t0,t1] of footprint edge i that the passage cuts, or null. */
export function passageCut(b:Building,i:number):[number,number]|null{
  const p=passageOf(b);if(!p)return null;
  const f=frame(p),a=b.footprint[i],c=b.footprint[(i+1)%b.footprint.length];
  const s0=f.side(a),s1=f.side(c);if(Math.abs(s1-s0)<1e-6)return null;
  let t0=(-f.half-s0)/(s1-s0),t1=(f.half-s0)/(s1-s0);if(t0>t1)[t0,t1]=[t1,t0];
  t0=Math.max(0,t0);t1=Math.min(1,t1);if(t1-t0<1e-4)return null;
  const tm=(t0+t1)/2,m:Point=[a[0]+(c[0]-a[0])*tm,a[1]+(c[1]-a[1])*tm],along=f.along(m);
  return along>=0&&along<=f.L?[t0,t1]:null;
}

/** Sutherland–Hodgman clip of a polygon by the half plane side(q)*sign >= limit. */
function clip(poly:Point[],test:(q:Point)=>number){
  const out:Point[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],c=poly[(i+1)%poly.length],ta=test(a),tc=test(c);
    if(ta>=0)out.push(a);
    if((ta>=0)!==(tc>=0)){const t=ta/(ta-tc);out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]);}
  }
  return out;
}

/** The footprint minus the passage strip, as two walkable-between colliders. */
export function passageColliders(b:Building,polygon:Point[]):Point[][]{
  const p=passageOf(b);if(!p)return [polygon];
  const f=frame(p);
  return [clip(polygon,q=>-f.side(q)-f.half),clip(polygon,q=>f.side(q)-f.half)].filter(x=>x.length>=3);
}

/** Tunnel side walls, ceiling, canopy and the yellow gas pipe across the opening. */
export function renderPassage(b:Building,base:number,batch:Batches,m:Record<string,StandardMaterial>){
  const p=passageOf(b);if(!p)return;
  const f=frame(p),yaw=Math.atan2(f.ux,f.uz);
  const at=(along:number,side:number,y:number)=>new Vector3(p.from[0]+f.ux*along+f.nx*side,base+y,p.from[1]+f.uz*along+f.nz*side);
  // Only the part of the strip inside the building is a tunnel.
  const inside:number[]=[];for(let k=0;k<=60;k++){const a=f.L*k/60,q:Point=[p.from[0]+f.ux*a,p.from[1]+f.uz*a];if(inPoly(q,b.footprint))inside.push(a);}
  if(!inside.length)return;
  const a0=Math.min(...inside)-.15,a1=Math.max(...inside)+.15,mid=(a0+a1)/2,len=a1-a0;
  for(const side of [-1,1])batch.add('passage-walls-'+m.entryWall.name,'box',m.entryWall,at(mid,side*(f.half+.1),p.height/2-.4),new Vector3(.2,p.height+.8,len),yaw);
  batch.add('passage-ceiling-'+m.trim.name,'box',m.trim,at(mid,0,p.height+.05),new Vector3(p.width+.4,.1,len),yaw);
  batch.add('passage-plinth-'+m.plinth.name,'box',m.plinth,at(mid,-(f.half-.02),.25),new Vector3(.06,.5,len),yaw);
  batch.add('passage-plinth-'+m.plinth.name,'box',m.plinth,at(mid,f.half-.02,.25),new Vector3(.06,.5,len),yaw);
  if(p.canopy){
    // Shallow canopy over the entry face, as on the 2025 view.
    batch.add('passage-canopy-'+m.entryWall.name,'box',m.entryWall,at(a0-.9,0,p.height+.15),new Vector3(p.width+.8,.22,1.8),yaw);
  }
  if(p.gasPipe&&m.gasPipe){
    for(const y of [p.height+.45])batch.add('passage-gas-pipe-'+m.gasPipe.name,'box',m.gasPipe,at(a0-.12,0,y),new Vector3(p.width+1.2,.08,.08),yaw);
    for(const side of [-1,1])batch.add('passage-gas-pipe-'+m.gasPipe.name,'box',m.gasPipe,at(a0-.12,side*(f.half+.6),p.height+.05),new Vector3(.08,.8,.08),yaw);
  }
}

function inPoly(p:Point,poly:Point[]){let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],c=poly[j];if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])r=!r;}return r;}
