import type {Point,Road} from '../world/types';
import {terrainHeight} from '../world/math';

export const isPedestrian=(r:Road)=>['footway','path','cycleway','pedestrian','steps'].includes(r.kind);
export const isUnpaved=(r:Road)=>['unpaved','ground','dirt','earth','grass','gravel','fine_gravel','sand','mud','compacted'].includes(r.surface??'')||r.kind==='path'&&!r.surface;
export interface GroundStrip {points:Point[];heights:number[];bounds:number[];minimumApproachHeight?:number;surfaceUV?:(x:number,z:number)=>Point}
export function crossSection(r:Road) {
  const loose=isUnpaved(r);
  const section={lift:loose?.022:isPedestrian(r)?.055:.035,kerbWidth:.18,kerbLift:.17,...r.crossSection};
  if(loose)return {...section,kerbSides:[]};
  // Editor-created walks can bypass the dataset generator.
  if(isPedestrian(r)&&r.kind!=='steps'&&!section.kerbSides?.length){
    section.kerbSides=['left','right'];
    section.kerbWidth=.16;
    section.kerbLift=section.lift+.035;
  }
  return section;
}
/** Shared mesh/grounding quads. Mitres are calculated before densifying, so
 * neighbouring sections meet without rounded gaps. Widths and lifts are metres. */
export function stripQuads(points:Point[],width:number,lift:number,offset=0,terminal?:{endLift:number;length:number;flare?:number},spacing=1,alignTexture=false):GroundStrip[] {
  const clean=points.filter((p,i)=>!i||Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])>1e-5);
  if(clean.length<2)return [];
  const progress=[0];for(let i=1;i<clean.length;i++)progress.push(progress.at(-1)!+Math.hypot(clean[i][0]-clean[i-1][0],clean[i][1]-clean[i-1][1]));
  const total=progress.at(-1)!;
  const heightAt=(distance:number)=>terminal&&terminal.length>0
    ?terminal.endLift+(lift-terminal.endLift)*Math.min(1,Math.max(0,(total-distance)/terminal.length))
    :lift;
  const edges=clean.map((p,i)=>{
    const normal=(a:Point,b:Point):Point=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return [-(b[1]-a[1])/d,(b[0]-a[0])/d];};
    const before=normal(clean[Math.max(0,i-1)],clean[i===0?1:i]),after=normal(clean[i===clean.length-1?i-1:i],clean[Math.min(clean.length-1,i+1)]);
    let nx=before[0]+after[0],nz=before[1]+after[1],len=Math.hypot(nx,nz);
    if(len<.01){nx=after[0];nz=after[1];len=1;}
    nx/=len;nz/=len;const divisor=Math.max(.4,nx*after[0]+nz*after[1]);
    return [-.5,.5].map(s=>[p[0]+nx*(offset+width*s)/divisor,p[1]+nz*(offset+width*s)/divisor] as Point);
  });
  // Sharp joins (> ~64°): a mitred offset strip (kerb, verge) would spike metres
  // into the lawn. Bevel instead: each segment ends on its own normal there.
  const sharp=clean.map((p,i)=>{
    if(i===0||i===clean.length-1)return false;
    const a=clean[i-1],b=clean[i+1],u=[p[0]-a[0],p[1]-a[1]],v=[b[0]-p[0],b[1]-p[1]],lu=Math.hypot(u[0],u[1]),lv=Math.hypot(v[0],v[1]);
    return (u[0]*v[0]+u[1]*v[1])/(lu*lv)<.45&&Math.abs(offset)+width/2>.5;
  });
  const segmentEdge=(i:number,from:number,to:number)=>{const d=Math.hypot(clean[to][0]-clean[from][0],clean[to][1]-clean[from][1]),nx=-(clean[to][1]-clean[from][1])/d,nz=(clean[to][0]-clean[from][0])/d,p=clean[i];
    return [-.5,.5].map(s=>[p[0]+nx*(offset+width*s),p[1]+nz*(offset+width*s)] as Point);};
  const result:GroundStrip[]=[];
  for(let i=1;i<edges.length;i++) {
    const count=Math.max(1,Math.ceil(Math.hypot(clean[i][0]-clean[i-1][0],clean[i][1]-clean[i-1][1])/spacing));
    const e0=sharp[i-1]?segmentEdge(i-1,i-1,i):edges[i-1],e1=sharp[i]?segmentEdge(i,i-1,i):edges[i];
    const at=(t:number,s:number):Point=>{
      const x=e0[s][0]*(1-t)+e1[s][0]*t,z=e0[s][1]*(1-t)+e1[s][1]*t;
      if(!terminal?.flare||terminal.length<=0)return [x,z];
      // The last two metres are inside the carriageway. Curve the walk
      // and both edges of each kerb together up to the clipping line.
      const remaining=total-progress[i-1]-t*len;
      const f=Math.min(1,Math.max(0,(terminal.length-remaining)/Math.max(.1,terminal.length-2)));
      const shift=(Math.sign(offset)||2*s-1)*terminal.flare*f*f;
      return [x-uz*shift,z+ux*shift];
    };
    // Keep the original route station through junction clipping. In particular
    // a cut triangle must not restart a concrete joint on either exposed rim.
    const [x0,z0]=clean[i-1],len=progress[i]-progress[i-1],ux=(clean[i][0]-x0)/len,uz=(clean[i][1]-z0)/len;
    const surfaceUV=alignTexture?(x:number,z:number):Point=>[
      (progress[i-1]+(x-x0)*ux+(z-z0)*uz)/4,
      .5+((z-z0)*ux-(x-x0)*uz-offset)/width
    ]:undefined;
    // Fill the outside of a sharp turn with concentric arcs. Inside
    // corners overlap and are clipped by resolveSurfaces. Use equal
    // angular stations for the adjacent kerb and the road beneath it.
    if(sharp[i-1]){
      const a=clean[i-2],b=clean[i-1],theta=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const delta=Math.atan2(Math.cos(theta)*uz-Math.sin(theta)*ux,Math.cos(theta)*ux+Math.sin(theta)*uz);
      const side=-Math.sign(delta),outer=offset+side*width/2,inner=side*Math.max(0,side*offset-width/2);
      if(side*outer>0){
        const steps=Math.ceil(Math.abs(delta)/(Math.PI/12)),h=heightAt(progress[i-1]);
        const arc=(j:number,r:number):Point=>[x0-r*Math.sin(theta+delta*j/steps),z0+r*Math.cos(theta+delta*j/steps)];
        for(let j=0;j<steps;j++){
          const points=[arc(j,inner),arc(j,outer),arc(j+1,inner),arc(j+1,outer)];
          if(!inner)[points[1],points[2],points[3]]=[points[1],points[3],points[3]];
          const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
          result.push({points,surfaceUV,heights:points.map(p=>terrainHeight(...p)+h),bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]});
        }
      }
    }
    for(let j=0;j<count;j++) {
      const q=[at(j/count,0),at(j/count,1),at((j+1)/count,0),at((j+1)/count,1)];
      const h0=heightAt(progress[i-1]+(progress[i]-progress[i-1])*j/count),h1=heightAt(progress[i-1]+(progress[i]-progress[i-1])*(j+1)/count);
      result.push({points:q,surfaceUV,heights:q.map((p,index)=>terrainHeight(...p)+(index<2?h0:h1)),bounds:[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]});
    }
  }
  return result;
}
/** Triangle interpolation exactly matches the surface mesh, including edges. */
export function stripHeight(q:GroundStrip,x:number,z:number):number|null {
  if(x<q.bounds[0]-1e-7||z<q.bounds[1]-1e-7||x>q.bounds[2]+1e-7||z>q.bounds[3]+1e-7)return null;
  for(const [a,b,c] of [[0,2,1],[1,2,3]]) {
    const p=q.points[a],r=q.points[b],s=q.points[c],den=(r[1]-s[1])*(p[0]-s[0])+(s[0]-r[0])*(p[1]-s[1]);
    if(Math.abs(den)<1e-10)continue;
    const u=((r[1]-s[1])*(x-s[0])+(s[0]-r[0])*(z-s[1]))/den,v=((s[1]-p[1])*(x-s[0])+(p[0]-s[0])*(z-s[1]))/den,w=1-u-v;
    if(Math.min(u,v,w)>=-1e-7)return u*q.heights[a]+v*q.heights[b]+w*q.heights[c];
  }
  return null;
}
