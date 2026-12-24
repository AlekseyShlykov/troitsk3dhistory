import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import audit from '../data/overrides/era-2005-buildings.json';
import type {Building,WorldData} from '../src/world/types';
import {installElevation} from '../src/world/elevation';
import {snapshot,stageAt} from '../src/timeline/snapshot';
import {buildingProfile} from '../src/buildings/profile';
import {eraGeometry} from '../src/buildings/era-model';

installElevation(dem as never);
const data=raw as unknown as WorldData,get=(id:string)=>data.buildings.find(b=>b.id===id)! as Building;

describe('2026-12-08 panorama building audit',()=>{
 it('applies audited storey counts with consistent profiles',()=>{
  // Polyclinic: four storeys per the 2026-12-16 photo review (PastVu 1998, panoramas 2010–2025), not five.
  const floors={'osm-way-39621940':4,'osm-way-144327014':1,'osm-way-27950159':4,'osm-way-1265837301':2,'osm-way-144329570':1};
  for(const [id,n] of Object.entries(floors)){
   const b=get(id);expect(b.floors.value,id).toBe(n);expect(b.floors.evidence.some(e=>e==='building-panorama-audit-2026'||/-panoramas-20\d\d-2025$/.test(e)||/^in-ya/.test(e)),id).toBe(true);
   expect(buildingProfile(b).levels.length).toBe(n+1);
  }
 });
 it('adds 2005 presence only with a 2010/2012 view or the owner low-rise rule, never for audited absences',()=>{
  const present=snapshot(data,2005).map(b=>b.id);
  for(const [id,patch] of Object.entries(audit.buildings) as [string,{presencePeriods?:{evidence:string[]}[]}][]){
   if(!patch.presencePeriods)continue;
   // 2026-12-16: the small outline at Сиреневый 11А is a phantom (no structure on any photograph) and is removed.
   if(id==='osm-way-694519272'){expect(data.buildings.some(b=>b.id===id)).toBe(false);continue;}
   // Two houses are missing on the satellite image of 2004–2007: the restaurant on Физическая, still a forest, and Черенкова, 6с2,
   // where the panorama of 2010 shows another, brick building (2026-12-24).
   if(['osm-way-688136384','osm-way-1253353043'].includes(id)){expect(present,id).not.toContain(id);continue;}
   expect(present,id).toContain(id);
   const b=get(id);
   if(patch.presencePeriods[0].evidence.includes('owner-2005-low-rise-2026'))expect(b.floors.value,id).toBeLessThanOrEqual(3);
   if(!b.presencePeriods?.some(p=>p.year===1985))expect(stageAt(b,1985),id).toBe('absent');
  }
  // 2010 woodland/construction on the site keeps these out of 2005.
  for(const id of ['osm-way-503207700','osm-way-1067987564','osm-way-602891292','osm-way-696951549','osm-way-503207701'])expect(present).not.toContain(id);
 });
});

describe('«Детский мир» per-era model',()=>{
 const dm=()=>get('osm-way-41902200');
 it('is a construction stage in 1985 and complete later',()=>{
  expect(stageAt(dm(),1985)).toBe('construction');expect(stageAt(dm(),2005)).toBe('complete');expect(stageAt(dm(),2025)).toBe('complete');
  expect(dm().started.evidence).toContain('pastvu-665515');
 });
 it('has relief, lanterns, canopy and the NE arched stair in 2005 and 2025, with era palettes',()=>{
  for(const year of [2005,2025] as const){
   const g=eraGeometry(dm(),year)!;
   for(const key of ['relief','lanternGlass','metalRoof','canopy','signBand','louvre','concrete'])expect(g.buffers.has(key),`${year} ${key}`).toBe(true);
   expect(g.surfaces.length).toBeGreaterThan(20);expect(g.colliders.length).toBeGreaterThan(5);
  }
  const p=dm().eraModel!.value.palettes;expect(p['2005'].signBand.color).not.toBe(p['2025'].signBand.color);
 });
});

import {passageColliders,passageCut} from '../src/buildings/passage';
import {playObjectGround} from '../src/environment/play-objects';
import {landmarksAt} from '../src/timeline/environment';
describe('2026-12-08 boulevard objects and Сиреневый 6 passage',()=>{
 it('cuts the bend walls and splits the collider so the passage is walkable',()=>{
  const b=get('osm-way-138246207');expect(b.passage).toBeDefined();
  const cuts=b.footprint.map((_,i)=>passageCut(b,i)).filter(Boolean);expect(cuts.length).toBeGreaterThanOrEqual(2);
  const parts=passageColliders(b,b.footprint);expect(parts).toHaveLength(2);
  const mid:[number,number]=[(356.9+362.6)/2,(321.9+303.4)/2];
  const inside=(p:[number,number],poly:[number,number][])=>{let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],c=poly[j];if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])r=!r;}return r;};
  expect(parts.some(poly=>inside(mid,poly))).toBe(false);
 });
 it('adds the slide, play fortress and sundial from 2005 with walkable slide tops',()=>{
  for(const year of [2005,2025] as const){const ids=landmarksAt(data,year).map(l=>l.id);for(const id of ['sirenevy-brick-slide','sirenevy6-brick-fort','sirenevy-sundial'])expect(ids).toContain(id);}
  expect(landmarksAt(data,1985).some(l=>l.id==='sirenevy-brick-slide')).toBe(false);
  expect(playObjectGround(landmarksAt(data,2025).find(l=>l.id==='sirenevy-brick-slide')!).length).toBeGreaterThan(5);
 });
});
