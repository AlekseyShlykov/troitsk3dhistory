import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {buildingModelsAt,buildingFinishAt} from '../src/buildings/presentation';
import {BuildingGeometryCache,type BuildingGeometry} from '../src/buildings/geometry-cache';
import {landAt,roadsAt,landmarksAt} from '../src/timeline/environment';
import {planterGround} from '../src/environment/public-spaces';
import {terrainHeight} from '../src/world/math';
import {installElevation} from '../src/world/elevation';
import dem from '../public/data/elevation.json';
const data=raw as unknown as WorldData;
installElevation(dem);
describe('shared model geometry and independent period finishes',()=>{
 it('changes the evidenced2005 concrete finish without changing the imported model or chronology',()=>{
  for(const id of ['osm-way-116967651','osm-way-44104616']){
   const old=buildingModelsAt(data,2005).find(b=>b.id===id)!,modern=buildingModelsAt(data,2025).find(b=>b.id===id)!;
   expect(old.footprint).toEqual(modern.footprint);expect(old.modelAsset).toEqual(modern.modelAsset);
   expect(buildingFinishAt(old,2005).wallColor).toMatch(/^#[a-f0-9]{6}$/);
   expect(buildingFinishAt(old,2005).observation?.observedYear).toBe(2010);
   expect(buildingFinishAt(modern,2025).wallColor).toBeUndefined();
   expect(buildingFinishAt(old,1985).fallback).toBe(id!=='osm-way-44104616');
  }
  const b=buildingModelsAt(data,2005).find(b=>b.id==='osm-way-44104617')!;
  expect(buildingFinishAt(b,2005).materialYear).toBe(2025);
  expect(buildingFinishAt({...b,finishPeriods:[{year:2005,observedYear:2010,wallColor:'#ff0000',confidence:'unknown',evidence:[],note:''}]},2005).fallback).toBe(true);
 });
 it('reuses vertex arrays and bounds cache retention rather than retaining whole era scenes',()=>{
  const cache=new BuildingGeometryCache(200),a:BuildingGeometry={positions:[0,0,0],normals:[0,1,0],indices:[0],uvs:[0,0]};let calls=0;
  const bake=()=>{calls++;return a;};
  expect(cache.get('house/footprint/datum',bake)).toBe(cache.get('house/footprint/datum',bake));expect(calls).toBe(1);
  cache.get('house/changed-datum',bake);cache.get('another-house',bake);
  expect(cache.stats().estimatedArrayBytes).toBeLessThanOrEqual(200);expect(cache.stats().hits).toBe(1);
  cache.clear();expect(cache.stats().entries).toBe(0);
 });
});
describe('panorama-reviewed ground partitions',()=>{
 it('keeps2010-proxy walks separate from modern cycle lanes and lawn boundaries while sharing owner-requested kerbs',()=>{
  const old=roadsAt(data,2005).filter(r=>r.id==='historical-east-sidewalk');
  const modern=roadsAt(data,2025).filter(r=>r.id.startsWith('era-review-'));
  expect(old.length).toBeGreaterThan(0);expect(old.every(r=>r.kind==='footway'&&r.crossSection?.vergeLift===.15)).toBe(true);
  expect(old[0].periods?.find(p=>p.year===2005)?.evidence).toContain('era-panorama-2010-review');
  expect(modern).toHaveLength(2);expect(roadsAt(data,2025).some(r=>r.id==='osm-way-144315521'&&r.kind==='cycleway')).toBe(true);expect(modern.every(r=>r.surface==='asphalt')).toBe(true);
  expect(roadsAt(data,1985).some(r=>r.id.startsWith('era-review-'))).toBe(false);
  expect(landAt(data,2025).some(l=>l.id.startsWith('era-review-2025-lawn'))).toBe(true);
  expect(landAt(data,2005).some(l=>l.id.startsWith('era-review-2025-lawn'))).toBe(false);
 });
 it('fills raised plaza beds above the paving, with matching ground triangles',()=>{
  for(const l of landmarksAt(data,2025).filter(l=>l.kind==='planter')){
   const triangles=planterGround(l);expect(triangles.length).toBeGreaterThan(0);
   for(const q of triangles)for(const [i,p] of q.points.entries())expect(q.heights[i]-terrainHeight(...p)).toBeCloseTo((l.height??.48)-.05);
  }
 });
});
