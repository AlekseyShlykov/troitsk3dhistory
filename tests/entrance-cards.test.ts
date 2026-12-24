import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import cards from '../data/raw/entrance-markers-2026-11-29.json';
import review from '../data/processed/evidence/entrance-card-review.json';
import {geoToLocal,inPolygon} from '../src/world/math';
import {snapshot} from '../src/timeline/snapshot';
import {entranceDesign} from '../src/buildings/entrance';
import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData;
// Houses with a facade read from photographs keep the numbered cards apart from the drawn doors (2026-12-24).
const doorsOf=(b:WorldData['buildings'][number])=>(b.entranceCards??b.entrances)!.value;
describe('reviewed public entrance cards',()=>{
 it('aligns source points to the outward wall and retains the measured discrepancy',()=>{
  expect(new Set(cards.buildings.map(b=>b.building)).size).toBe(cards.buildings.length);
  for(const group of review.buildings){
   const b=data.buildings.find(b=>b.id===group.building)!,source=cards.buildings.find(g=>g.building===b.id)!;
   // Later photographs may add an exterior door omitted from the old card.
   expect(doorsOf(b).length).toBeGreaterThanOrEqual(source.markers.length);
   for(const [i,m] of group.markers.entries()){
    const e=doorsOf(b)[i],point=source.markers[i].point as Point,p=geoToLocal(point[0],point[1],data.meta.origin);
    expect(Math.hypot(p[0]-e.position[0],p[1]-e.position[1])).toBeCloseTo(m.alignmentMetres,2);
    expect(m.sourceUrl).toBe(source.markers[i].url);expect(m.alignmentMetres).toBeLessThan(12);
    expect(inPolygon([e.position[0]+e.normal[0]*.3,e.position[1]+e.normal[1]*.3],b.footprint)).toBe(false);
    expect(inPolygon([e.position[0]-e.normal[0]*.3,e.position[1]-e.normal[1]*.3],b.footprint)).toBe(true);
    if(b.entranceCards)expect(b.entrances!.value).toEqual([]);
    else if(b.id==='osm-way-138246207')expect(entranceDesign(b,e,2025).steps).toBe(4);
    else if(e.design?.modernOnly)expect(entranceDesign(b,e,2005).steps).toBe(0);
    else expect(entranceDesign(b,e,2025).steps).toBe(0);
    if(!e.label)expect(e.noPlate).toBe(true);
    for(const other of doorsOf(b).slice(i+1))expect(Math.hypot(e.position[0]-other.position[0],e.position[1]-other.position[1])).toBeGreaterThan(1.55);
   }
  }
 });
 it('keeps grouped cards distinct from physical staircase counts',()=>{
  const b=data.buildings.find(b=>b.osmId===503211625)!;
  expect(doorsOf(b).map(e=>e.label)).toEqual(['1,2','3,4']);
  expect(doorsOf(b)).toHaveLength(2);
  expect(data.buildings.find(b=>b.osmId===44104663)!.stairwells).toBeUndefined();
 });
 it('preserves door coordinates across present eras without backdating new houses',()=>{
  for(const year of [1985,2005,2025] as const){
   const selected=snapshot(data,year);
   for(const group of cards.buildings){
    const b=selected.find(b=>b.id===group.building);
    if(b)expect(doorsOf(b)).toEqual(doorsOf(data.buildings.find(x=>x.id===b.id)!));
   }
   if(year<2025)for(const id of [503210194,503210197,503210199,503217692,503217686,503217689])expect(selected.some(b=>b.osmId===id)).toBe(false);
  }
 });
 it('uses full municipal records for the three reported years and separates basement levels',()=>{
  for(const [id,year] of [[116967651,1976],[116967650,1976],[44104608,1977]]){
   const b=data.buildings.find(b=>b.osmId===id)!;
   expect(b.completed.value).toBe(year);expect(b.completed.confidence).toBe('verified');
   expect(b.completed.evidence.some(s=>s.startsWith('mos-primary-years-'))).toBe(true);
  }
  for(const id of [503217692,503217686,503217689]){
   const b=data.buildings.find(b=>b.osmId===id)!;
   expect(b.floors.value).toBe(6);expect(b.floors.confidence).toBe('verified');
   expect(b.floors.note).toContain('underground');expect(b.stairwells!.value).toBe(3);
  }
 });
});
