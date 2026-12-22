import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import review from '../data/processed/evidence/tree-cover-recheck.json';
import additions from '../data/processed/geography/tree-cover-review.json';
import type {WorldData} from '../src/world/types';
import {landAt} from '../src/timeline/environment';
import {inLand} from '../src/world/math';
const data=raw as unknown as WorldData;
describe('dated woodland and park canopy recheck',()=>{
 it('keeps new canopy tied to its own satellite year, without backdating modern parks',()=>{
  expect(additions.polygons.length).toBeGreaterThan(20);
  for(const p of additions.polygons){
   expect(p.kind).toBe('wood');expect(p.periods).toHaveLength(1);
   const year=p.periods[0].year;
   expect(p.periods[0].confidence).toBe('inferred');expect(p.periods[0].evidence).toContain(year===2025?'sentinel-2025-review':`landsat-${year}`);
   expect(landAt(data,year as 1985|2005|2025).some(l=>l.id===p.id)).toBe(true);
   for(const other of [1985,2005,2025] as const)if(other!==year)expect(landAt(data,other).some(l=>l.id===p.id)).toBe(false);
   for(const id of p.periods[0].evidence)expect(data.evidence.some(e=>e.id===id)).toBe(true);
  }
  expect(landAt(data,1985).some(l=>l.kind==='park')).toBe(false);
 });
 it('reviews all five parks individually and leaves unsupported1985 small-square cover unresolved',()=>{
  const modern=review.years.find(y=>y.year===2025)!;
  // The Pushkovykh-extension park (2026-12-08) is outside the 2026-12-02 canopy review.
  const parks=data.land.filter(l=>l.kind==='park'&&l.id!=='osm-way-83914101'&&l.id!=='osm-way-39622895'&&l.points.some(p=>p[1]<1790)); // northern extension 2026-12-22 is outside the canopy review // + Октябрьский NE extension (2026-12-18)expect(parks).toHaveLength(5);
  expect(modern.regions.filter(r=>r.kind==='park').map(r=>r.id).sort()).toEqual(parks.map(l=>l.id).sort());
  for(const r of modern.regions){expect(r.positiveCanopyAreaM2).toBeGreaterThan(100);expect(r.positiveCanopyAreaM2).toBeLessThanOrEqual(r.envelopeAreaM2+1);}
  const old=review.years.find(y=>y.year===1985)!.regions.find(r=>r.id==='osm-way-358465613')!;
  expect(old.positiveCanopyAreaM2).toBe(0);
  expect(review.years.find(y=>y.year===2005)!.regions.find(r=>r.id===old.id)!.positiveCanopyAreaM2).toBeGreaterThan(0);
 });
 it('restores woodland cores beyond the old narrow envelopes while retaining explicit clearings',()=>{
  const added=(year:1985|2005|2025)=>landAt(data,year).filter(p=>p.id.startsWith('tree-cover-review-'));
  for(const year of [1985,2005] as const){
   expect(review.years.find(y=>y.year===year)!.addedCoreAreaM2).toBeGreaterThan(500000);
   expect(added(year).some(p=>p.points.some(v=>v[1]>800))).toBe(true);
   expect(added(year).some(p=>p.points.some(v=>v[0]>600))).toBe(true);
  }
  // An explicit old clearing cannot be erased by combining new canopy masks.
  const hole=data.land.find(l=>l.id==='woodland-2005-1')!.holes![0];
  const centre:[number,number]=[hole.reduce((n,p)=>n+p[0],0)/hole.length,hole.reduce((n,p)=>n+p[1],0)/hole.length];
  expect(inLand(centre,data.land.find(l=>l.id==='woodland-2005-1')!)).toBe(false);
  expect(added(2005).some(p=>inLand(centre,p))).toBe(false);
 });
});
