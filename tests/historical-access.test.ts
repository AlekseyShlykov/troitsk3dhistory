import {describe,it,expect} from 'vitest';
import {designed} from './helpers/connectors';
import walks from '../data/overrides/walks-1985.json';
import raw from '../public/data/world.json';
import audit from '../data/processed/historical/access-audit.json';
import {roadsAt} from '../src/timeline/environment';
import {stageAt} from '../src/timeline/snapshot';
import {crossSection} from '../src/environment/surfaces';
import type {Point,WorldData} from '../src/world/types';
const data=raw as unknown as WorldData;
const distance=(p:Point,a:Point,b:Point)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
 const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)):0;
 return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);
};
describe('historical courtyard access with explicit uncertainty',()=>{
 it('reuses surviving entrance paths only at dated complete buildings',()=>{
  for(const year of [1985,2005] as const){
   const routes=roadsAt(data,year),rows=audit.approaches.filter(a=>a.year===year);
   expect(rows.filter(a=>a.role==='entrance').length).toBeGreaterThanOrEqual(year===1985?40:44);
   for(const row of rows){
    const b=data.buildings.find(b=>b.id===row.buildingId)!,r=routes.find(r=>r.id===row.id)!;
    expect(stageAt(b,year),b.address).toBe('complete');
    expect(b.completed.value).not.toBeNull();
    const p=r.periods!.find(p=>p.year===year)!;
    expect(p.accessFor).toBe(b.id);expect(p.confidence).toBe('inferred');
    expect(p.evidence).toContain('owner-historical-access-2026');
    const modern=roadsAt(data,2025).find(r=>r.id===row.id)!;
    const revised=walks.alignments[row.id as keyof typeof walks.alignments];
    if(year===1985 && revised){
     expect(r.points).toEqual(revised.points);
     if(row.role==='entrance'){
      expect(b.footprint).toContainEqual(r.points[0]);
      expect(r.points).toHaveLength(2);
     }
    }else{
     const base=designed(modern,2025);expect(designed(r,year).slice(0,base.length)).toEqual(base);
    }
   }
  }
  for(const id of ['44104622','44104623']){
   expect(roadsAt(data,1985).some(r=>r.periods?.some(p=>p.year===1985&&p.accessFor==='osm-way-'+id))).toBe(false);
   expect(roadsAt(data,2005).filter(r=>r.id.startsWith('observed-entry-'+id))).toHaveLength(2);
  }
  expect(roadsAt(data,1985).some(r=>r.id==='context-ambulance-approach')).toBe(false);
  expect(roadsAt(data,2005).some(r=>r.id==='october4-playground-path')).toBe(false);
 });
 it('joins every reconstructed door path to a frontage or courtyard drive',()=>{
  for(const year of [1985,2005] as const){
   const routes=roadsAt(data,year);
   for(const row of audit.approaches.filter(a=>a.year===year&&a.role==='entrance')){
    const r=routes.find(r=>r.id===row.id)!,end=r.points.at(-1)!;
    const gap=Math.min(...routes.filter(t=>t.id!==r.id).flatMap(t=>t.points.slice(1).map((b,i)=>distance(end,t.points[i],b)-(t.width+r.width)/2)));
    expect(gap,row.id).toBeLessThan(.05);
   }
  }
 });
 it('restores the missing 2005 courtyard/sidewalk and resolves each era surface independently',()=>{
  const modern=roadsAt(data,2025);
  expect(modern.filter(r=>!r.id.startsWith('era-review-')&&!r.id.startsWith('street-review-')&&!r.id.startsWith('grove-october8-sirenevy15-'))).toHaveLength(1067+14+28+900+334); // +334 Городская, Калужское шоссе, ТРИНИТИ and «Заречье» up to the garages (2026-12-24, evening). +900 routes from мкр В to the Desna, along the highway, at the institutes and in the forest (2026-12-23, 2026-12-24); +28 net Академическая площадь quarter walks and drives (2026-12-23); +59 routes of мкр В west of Курочкина and the forest between the districts (2026-12-22, evening); +250 northern extension routes (2026-12-22); +7 five-street review paths (2026-12-19); 396 + 181 Pushkovykh + 54 Kaluzhskoe-strip routes + 4 owner-review 2026-12-15 walks (forest link, School 3 alley and passage, School 5 approach) + 10 kindergarten/pool/Сиреневый 11 drives and walks (2026-12-16) + 89 Октябрьский NE routes (2026-12-18)
  expect(modern.filter(r=>r.id.startsWith('era-review-'))).toHaveLength(2);
  for(const year of [1985,2005] as const){
   const routes=roadsAt(data,year);
   for(const id of ['historical-east-sidewalk','historical-courtyard-2-8'])expect(routes.some(r=>r.id===id)).toBe(true);
   for(const r of routes){expect(r.kind).not.toBe('cycleway');if(crossSection(r).kerbSides?.length)expect(r.periods!.find(p=>p.year===year)!.evidence.some(id=>id==='owner-era-ground-grove-2026'||id==='edge22-owner'||id==='kerbs-owner-2026-12-25'||r.id.startsWith('quarter-')||/^(aq|mv|in|kw|kn|tx|dr|fz)-/.test(id)),r.id).toBe(true);}
   expect(new Set(routes.map(r=>r.id)).size).toBe(routes.length);
  }
  const r=data.environment!.paths.find(r=>r.id==='south-front-walk-44104616')!;
  expect(crossSection(roadsAt(data,1985).find(p=>p.id===r.id)!).lift).toBe(.14);
  expect(crossSection(modern.find(p=>p.id===r.id)!).lift).toBe(.14);
  const fixture={...data,roads:[{id:'surface-probe',kind:'footway',name:'probe',width:2,points:[[0,0],[1,0]],surface:'paving_stones',periods:[{year:2005,confidence:'inferred',evidence:['test'],surface:'asphalt'}]}],environment:undefined} as WorldData;
  expect(roadsAt(fixture,2005)[0].surface).toBe('asphalt');
 });
});
