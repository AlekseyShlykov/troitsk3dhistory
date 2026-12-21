import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {cityAt,streetAt} from '../src/ui/location';
import {snapshot} from '../src/timeline/snapshot';
import {entranceDesign} from '../src/buildings/entrance';
const data=raw as unknown as WorldData;
describe('Russian location and fixed entrance positions',()=>{
 it('shows one real street name instead of an authored sidewalk description',()=>{
  const path=data.environment!.paths.find(r=>r.name.includes('Восточный тротуар'))!;expect(streetAt(data,path.points[1],2025)).toBe('улица Солнечная');
  for(const name of ['Октябрьский проспект','Центральная улица','Сиреневый бульвар']){const r=data.roads.find(r=>r.name===name)!;const label=streetAt(data,r.points[Math.floor(r.points.length/2)],2025);expect(label).not.toContain('·');expect(label).not.toMatch(/тротуар|подъезд/i);}
  expect(cityAt(1985)).toBe('Троицк, Московская область');expect(cityAt(2005)).toBe(cityAt(1985));expect(cityAt(2025)).toBe('Троицк, Москва');
 });
 it('shares the12-storey vestibule architecture while keeping address-specific stairs and ramps',()=>{
  // II-57 houses; the 1989-93 extension towers reuse the October4 generator instead.
  const houses=data.buildings.filter(b=>b.floors.value===12&&b.tags.building==='apartments'&&b.modelAsset);expect(houses).toHaveLength(11);
  for(const b of houses)for(const e of b.entrances!.value){const d=entranceDesign(b,e,2025);expect([d.kind,d.width,d.depth,d.doorWidth]).toEqual(b.id==='osm-way-44104646'?['panel-vestibule',2.84,1.05,1.55]:['panel-vestibule',2.55,.65,1.75]);}
  expect(entranceDesign(houses.find(b=>b.osmId===44104625)!,houses.find(b=>b.osmId===44104625)!.entrances!.value.find(e=>e.label==='1'),2025).straightRamp).toBeDefined();
 });
 it('keeps authored entrance positions in every era when that house is present',()=>{
  for(const year of [1985,2005,2025] as const)for(const b of snapshot(data,year))if(b.entrances)expect(b.entrances.value).toEqual(data.buildings.find(x=>x.id===b.id)!.entrances!.value);
  for(const id of [40478076,44104646,44104647])expect(data.buildings.find(b=>b.osmId===id)!.entrances!.value).toHaveLength(3);
 });
});
