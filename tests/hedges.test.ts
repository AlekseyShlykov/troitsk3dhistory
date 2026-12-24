import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {hedgesAt,roadsAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
const segDist=(p:number[],a:number[],b:number[])=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz)||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
describe('roadside hedges from the 2025 panorama review',()=>{
 it('keeps modern hedges out of earlier years and dates the two post office shrub rows',()=>{
  const h=hedgesAt(data,2025);expect(h.length).toBeGreaterThan(50);
  const shrubs=hedgesAt(data,1985);
  expect(shrubs.length).toBeGreaterThan(100);
  for(const s of shrubs){
   if(s.id.startsWith('review21-')){
    expect(s.evidence.some(id=>id.startsWith('dec21-'))).toBe(true);
    expect([s.from,s.to,s.kind,s.confidence]).toEqual([1985,2025,'hedge','inferred']);
    continue;
   }
   if(s.id.startsWith('quarter-')){
    // Микрорайон В and the factory (2026-12-23): dated one by one in data/overrides/mkr-v-fabrika-2026-12-23.
    expect([s.from,s.confidence]).toEqual([1985,'inferred']);
    expect(s.evidence.every(id=>data.evidence.some(e=>e.id===id))).toBe(true);
    continue;
   }
   expect(s.id).toMatch(/^g85-/);
   // Clipped hedges along Школьная are photographed in 1985 (five-street review 2026-12-19).
   expect([s.from,s.to,s.kind,s.confidence]).toEqual([1985,1985,s.id.startsWith('g85-st-')||s.evidence.some(id=>/^(mv|in|gd)-/.test(id))?s.kind:'shrubs','inferred']);
   expect(['hedge','shrubs']).toContain(s.kind);
   expect(s.evidence.every(id=>data.evidence.some(e=>e.id===id))).toBe(true);
  }
  const earlier=hedgesAt(data,2005).filter(h=>!h.id.startsWith('review21-')&&!h.id.startsWith('quarter-'));
  for(const row of hedgesAt(data,2005).filter(h=>h.id.startsWith('review21-'))){
   expect(row.evidence.some(id=>id.startsWith('dec21-'))).toBe(true);
   expect(row.to).toBe(2025);
  }
  // Two post office shrub rows plus the 2010-panorama rows at the bath and the market (owner review 2026-12-15).
  const post=earlier.filter(row=>row.evidence.includes('pastvu-1080597'));
  expect(post).toHaveLength(2);
  // + three administration hedges seen in 2010/2012 panoramas and still standing in 2025 (review 2026-12-16).
  const admin=earlier.filter(row=>row.id.startsWith('whitehouse-hedge-'));expect(admin).toHaveLength(3);
  for(const row of admin){expect(row.to).toBe(2025);expect(row.evidence).toContain('whitehouse-panoramas-2010-2025');}
  const hospital=earlier.filter(row=>row.id.startsWith('d16-ran-'));
  expect(hospital).toHaveLength(3);
  for(const row of hospital){expect(row.to).toBe(2025);expect(row.evidence).toContain('d16-2603971');}
  // 2005 greenery pass (2026-12-18): planted rows carry their own zone evidence and stay in 2005.
  const planted=earlier.filter(row=>row.id.startsWith('g05-'));
  expect(planted.length).toBeGreaterThanOrEqual(4);
  for(const row of planted){expect([row.from,row.to]).toEqual([2005,2005]);expect(row.evidence.some(id=>id.startsWith('g05-')||id.startsWith('okt-')||/^(sp|pk|sh|ls|pi|kw|kn|tx|dr|fz|aq|mv|in|gd)-/.test(id)),row.id).toBe(true);} // + five-street review 2026-12-19
  expect(earlier.filter(row=>!post.includes(row)&&!admin.includes(row)&&!hospital.includes(row)&&!planted.includes(row)).map(row=>row.id).sort()).toEqual(['bath-front-shrubs-2005-0','bath-front-shrubs-2005-1',
   'market-lawn-hedge-2005-0','market-lawn-hedge-2005-1']);
  for(const row of post)expect(row.kind).toBe('shrubs');
  for(const row of earlier){expect(row.confidence).toBe('inferred');if(!admin.includes(row)&&!hospital.includes(row))expect(row.to).toBe(2005);}
  for(const x of h){expect(['hedge','shrubs']).toContain(x.kind);expect(x.evidence.length).toBeGreaterThan(0);for(const id of x.evidence)expect(data.evidence.some(e=>e.id===id),id).toBe(true);}
 });
 for(const year of [1985,2005,2025] as const)it('keeps hedges off the carriageways and paths in '+year,()=>{
  const routes=roadsAt(data,year).map(r=>({r,b:[Math.min(...r.points.map(p=>p[0]))-r.width,Math.min(...r.points.map(p=>p[1]))-r.width,Math.max(...r.points.map(p=>p[0]))+r.width,Math.max(...r.points.map(p=>p[1]))+r.width]}));
  for(const x of hedgesAt(data,year))if(year===2025||x.id.startsWith('quarter-'))for(const p of x.points)for(const {r,b} of routes){
   if(p[0]<b[0]-1||p[0]>b[2]+1||p[1]<b[1]-1||p[1]>b[3]+1)continue;
   expect(r.points.slice(1).every((b,i)=>segDist(p,r.points[i],b)>=r.width/2+.4),`${x.id} on ${r.id}`).toBe(true);
  }
 });
});
