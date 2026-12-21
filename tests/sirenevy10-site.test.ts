import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';import dem from '../public/data/elevation.json';
import {installElevation,installTerrainCuts} from '../src/world/elevation';import {terrainCutsAt,landmarksAt} from '../src/timeline/environment';import {siteGeometry,siteSurface} from '../src/buildings/site-model';import {buildingDatum} from '../src/buildings/profile';import {outwardNormal} from '../src/world/math';import {stripHeight} from '../src/environment/surfaces';import {entranceSurface,siteReplacesEntrance} from '../src/buildings/entrance';import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData,b=data.buildings.find(b=>b.id==='osm-way-44104643')!;
const P=(edge:number,s:number,d:number):Point=>{const a=b.footprint[edge],q=b.footprint[(edge+1)%b.footprint.length],L=Math.hypot(q[0]-a[0],q[1]-a[1]),n=outwardNormal(b.footprint,edge);return [a[0]+(q[0]-a[0])/L*s+n[0]*d,a[1]+(q[1]-a[1])/L*s+n[1]*d];};
describe('owner-identified Sirenevy10 boulevard entries',()=>{
 it('separates the high main/side entries and basement while retaining the opposite residential porch',()=>{
  installElevation(dem);installTerrainCuts(terrainCutsAt(data,2025));const g=siteGeometry(b)!,base=buildingDatum(b).base,at=(e:number,s:number,d:number)=>siteSurface(g,...P(e,s,d),stripHeight)!-base;
  expect(at(4,15.5,1.3)).toBeCloseTo(1.6);expect(at(7,2.7,1.3)).toBeCloseTo(1.6);
  expect(at(4,30.48,1)).toBeCloseTo(-.8);expect(at(4,30.48,5)).toBeCloseTo(.45);
  const residential=b.entrances!.value[0];expect(siteReplacesEntrance(b,residential)).toBe(false);expect(entranceSurface(b,residential,...residential.position,2025)).not.toBeNull();
  for(const key of g.buffers.keys())expect(b.siteModel!.value.palettes['2025'][key]).toBeDefined();
  installTerrainCuts([]);
 });
 it('reconstructs the fortress low piers, one higher turret and separate bench square from supplied references',()=>{
  const fort=landmarksAt(data,2025).find(l=>l.id==='sirenevy6-brick-fort')!;
  expect(fort.towers!.filter(t=>t.cap==='cone')).toHaveLength(1);expect(fort.towers!.filter(t=>t.cap==='flat').length).toBeGreaterThan(3);
  expect(fort.rings!.every(r=>r.h<=1.1)).toBe(true);expect(fort.benches!.length).toBeGreaterThanOrEqual(8);expect(fort.flowerbed).toBeDefined();expect(fort.sand).toBeUndefined();
  expect(landmarksAt(data,1985).some(l=>l.id===fort.id)).toBe(false);
 });
});
