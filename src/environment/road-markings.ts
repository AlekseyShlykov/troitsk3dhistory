import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Batches } from './batch';
import { roadsAt } from '../timeline/environment';
import { terrainHeight } from '../world/math';
import type { Point, WorldData, Year } from '../world/types';

// Paint sits just above the walkable road surface (kerbed profiles lift it).
const LIFT=.012;
export const markingsAt=(data:WorldData,year:Year)=>(data.environment?.roadMarkings??[]).filter(m=>year>=m.from&&year<=m.to);
export const crossingsAt=(data:WorldData,year:Year)=>(data.environment?.crossings??[]).filter(c=>year>=c.from&&year<=c.to);

/** Panorama-reviewed paint: centre line (dashed 3 m / 6 m gap, solid or double),
 * edge lines 0.35 m inside the carriageway edge, and zebra crossings. */
export function renderRoadMarkings(data:WorldData,year:Year,batch:Batches,paint:StandardMaterial,ground:(x:number,z:number)=>number=terrainHeight){
  const routes=new Map(roadsAt(data,year).map(r=>[r.id,r]));
  const line=(a:Point,b:Point,offset:number,from:number,to:number,width=.12)=>{
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,yaw=Math.atan2(ux,uz);
    for(let s=from;s<to-.05;s+=6){const e=Math.min(to,s+6),m=(s+e)/2,x=a[0]+ux*m-uz*offset,z=a[1]+uz*m+ux*offset;
      batch.add('road-marking-lines','box',paint,new Vector3(x,ground(x,z)+LIFT,z),new Vector3(width,.006,e-s),yaw);}
  };
  for(const m of markingsAt(data,year)){
    const r=routes.get(m.route);if(!r)continue;
    let carried=0;
    for(let i=0;i+1<r.points.length;i++){
      const a=r.points[i],b=r.points[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.3)continue;
      if(m.center==='dashed'){let s=carried;for(;s<L;s+=9)line(a,b,0,s,Math.min(L,s+3));carried=s-L;}
      else if(m.center==='solid')line(a,b,0,0,L);
      else if(m.center==='double'){line(a,b,.12,0,L,.1);line(a,b,-.12,0,L,.1);}
      if(m.edges)for(const side of [-1,1])line(a,b,side*(r.width/2-.35),0,L,.15);
    }
  }
  for(const c of crossingsAt(data,year)){
    // Stripes run along the carriageway, 0.45 m wide with 0.45 m gaps.
    const n=Math.max(3,Math.round(c.length/.9)),ux=Math.sin(c.yaw),uz=Math.cos(c.yaw);
    for(let k=0;k<n;k++){const o=(k-(n-1)/2)*.9,x=c.position[0]-uz*o,z=c.position[1]+ux*o;
      batch.add('road-marking-zebra','box',paint,new Vector3(x,ground(x,z)+LIFT+.002,z),new Vector3(.45,.006,3),c.yaw);}
  }
}
