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
  const floors={'osm-way-39621940':5,'osm-way-144327014':1,'osm-way-694519272':1,'osm-way-27950159':4,'osm-way-1265837301':2,'osm-way-144329570':1};
  for(const [id,n] of Object.entries(floors)){
   const b=get(id);expect(b.floors.value,id).toBe(n);expect(b.floors.evidence).toContain('building-panorama-audit-2026');
   expect(buildingProfile(b).levels.length).toBe(n+1);
  }
 });
 it('adds 2005 presence only with a 2010/2012 view or the owner low-rise rule, never for audited absences',()=>{
  const present=snapshot(data,2005).map(b=>b.id);
  for(const [id,patch] of Object.entries(audit.buildings) as [string,{presencePeriods?:{evidence:string[]}[]}][]){
   if(!patch.presencePeriods)continue;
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
