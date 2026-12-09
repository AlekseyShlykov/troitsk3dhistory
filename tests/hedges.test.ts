import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {hedgesAt,roadsAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
const segDist=(p:number[],a:number[],b:number[])=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz)||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
describe('roadside hedges from the 2025 panorama review',()=>{
 it('adds attributed 2025-only hedges and shrub rows',()=>{
  const h=hedgesAt(data,2025);expect(h.length).toBeGreaterThan(50);
  expect(hedgesAt(data,1985)).toHaveLength(0);expect(hedgesAt(data,2005)).toHaveLength(0);
  for(const x of h){expect(['hedge','shrubs']).toContain(x.kind);expect(x.evidence.length).toBeGreaterThan(0);for(const id of x.evidence)expect(data.evidence.some(e=>e.id===id),id).toBe(true);}
 });
 it('keeps hedges off the carriageways and paths',()=>{
  const routes=roadsAt(data,2025);
  for(const x of hedgesAt(data,2025))for(const p of x.points)for(const r of routes){
   if(Math.abs(r.points[0][0]-p[0])>400&&Math.abs(r.points[0][1]-p[1])>400)continue;
   expect(r.points.slice(1).every((b,i)=>segDist(p,r.points[i],b)>=r.width/2+.4),`${x.id} on ${r.id}`).toBe(true);
  }
 });
});
