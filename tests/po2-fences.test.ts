import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {fencesAt} from '../src/timeline/environment';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {fenceRuns,slabShape} from '../src/environment/fences';

const data=raw as unknown as WorldData;
describe('PO-2 fences around institutes and the boiler house (owner 2026-12-09)',()=>{
 it('closes each territory with PO-2 panels and leaves gates where routes enter',()=>{
  // ЦКИТ (138973018) keeps PO-2 in 1985 only: its street side has bar panels on the 2010/2025 panoramas (2026-12-22).
  const po2=fencesAt(data,2025).filter(f=>f.style==='po2'&&f.id.startsWith('po2-fence-'));
  expect(po2.map(f=>f.id).sort()).toEqual(['po2-fence-47028373']);
  // ИСАН (161888583) is drawn again with its gates and the later bar fence of the front (2026-12-24).
  for(const year of [1985,2005,2025] as const){
   const isan=fencesAt(data,year).filter(f=>f.id.startsWith('quarter-kaluga-fence-isan'));
   expect(isan.length,String(year)).toBeGreaterThan(0);expect(isan.some(f=>f.gaps?.length),String(year)).toBe(true);
  }
  // ИФВД and ИЗМИРАН: the side facing Калужское шоссе has bar panels on the 2010–2025 panoramas; the rest stays PO-2 (2026-12-23).
  for(const site of ['ifvd','izmiran'])expect(fencesAt(data,2025).filter(f=>f.style==='po2'&&f.id.startsWith('quarter-highway-fence-'+site)).length,site).toBeGreaterThan(0);
  expect(fencesAt(data,1985).some(f=>f.id==='po2-fence-138973018')).toBe(true);
  for(const f of po2){expect(f.height).toBe(2);expect(f.evidence).toContain('owner-po2-fences-2026');expect(fenceRuns(f).length).toBeGreaterThan(0);}
  expect(po2.find(f=>f.id==='po2-fence-47028373')!.gaps!.length).toBeGreaterThan(0);
 });
 it('extends the map to Kaluzhskoe shosse',()=>{
  expect(data.meta.bounds[2]).toBeGreaterThan(1700);
  expect(data.roads.filter(r=>r.name==='Калужское шоссе').some(r=>r.points.some(p=>p[1]>900))).toBe(true);
 });
});
// Fences whose 2025 colour was later checked against panoramas (2026-12-16 kindergarten review).
// Five-street review 2026-12-19: Лесная 2 kindergarten (bright green rods, ls-ya25-*) and the Пушковых/Пионерская
// kindergarten (grey rods) are panorama colours.
const PHOTO_COLORS:Record<string,string>={'school-fence-osm-way-44104644-0':'#2f6e4a',
 'school-fence-osm-way-144276675-0-2025':'#3e9b47','school-fence-osm-way-144315524-0-2025':'#5a5d5e'};
describe('metal bar fences around schools and kindergartens (owner 2026-12-09)',()=>{
 it('fences every school and kindergarten site with the School 1 look',()=>{
  const school=fencesAt(data,2025).filter(f=>f.id.startsWith('school-fence-'));
  // 6 since 2026-12-19: Спортивная 11 (КТЦ) never had a fence and the ДШИ (Пионерская 8) has none on the
  // 1998–2025 photographs, so those two owner fences were withdrawn.
  expect(school.length).toBeGreaterThanOrEqual(6);
  for(const f of school){expect(f.style).toBe('picket');expect(f.height).toBe(1.8);expect(f.color).toBe(PHOTO_COLORS[f.id]??'#4e7057');expect(f.evidence).toContain('owner-school-fences-2026');}
  expect(school.some(f=>f.id.startsWith('school-fence-osm-way-144276675'))).toBe(true);
  // Kindergarten 3 (44104630): the owner fence stays for 2005; 2025 follows the teal rod fence of the panoramas (2026-12-16).
  expect(fencesAt(data,2005).some(f=>f.id.startsWith('school-fence-osm-way-44104630'))).toBe(true);
  expect(fencesAt(data,2025).find(f=>f.id==='kg9-rod-fence-2025')?.color).toBe('#2e7d64');
  // School 5: owner fence kept for 1985; 2005/2025 follow the panoramas (review 2026-12-15).
  expect(fencesAt(data,1985).some(f=>f.id.startsWith('school-fence-osm-relation-2611805'))).toBe(true);
  // 2026-12-22: the same pale grey-green rod fence in 1985 and 2005 (owner; PastVu 1079402, 2000).
  expect(fencesAt(data,2005).find(f=>f.id==='school5-rod-fence-2005')?.color).toBe('#9eab98');
  expect(fencesAt(data,2025).find(f=>f.id==='school5-panel-fence-2025')?.color).toBe('#a9adab');
 });
});
describe('a PO-2 fence seen to its end',()=>{
 it('runs along Октябрьский past ТРИНИТИ in every era',()=>{
  for(const year of [1985,2005,2025] as const)expect(fencesAt(data,year).some(f=>f.style==='po2'&&f.points[0][0]===543.5&&f.points[0][1]===1074.4),String(year)).toBe(true);
 });
 it('wears the picture of the model on its distant panels',()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  try{
   const slab=slabShape(scene),p=slab.getVerticesData('position')!,n=slab.getVerticesData('normal')!,uv=slab.getVerticesData('uv')!;
   for(let i=0;i<p.length/3;i++){
    const across=n[i*3+2];if(Math.abs(across)<.5)continue;
    // Back on the left half, front on the right one, upright and not mirrored.
    expect(uv[i*2]).toBeGreaterThanOrEqual(across>0?.5:0);expect(uv[i*2]).toBeLessThanOrEqual(across>0?1:.5);
    expect(uv[i*2]-(across>0?.5:0)).toBeCloseTo(p[i*3]*.5,1);expect(uv[i*2+1]).toBeCloseTo(1-p[i*3+1],6);
   }
  }finally{scene.dispose();engine.dispose();}
 });
});
