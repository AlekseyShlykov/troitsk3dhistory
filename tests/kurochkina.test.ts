import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {stageAt} from '../src/timeline/snapshot';
import {fencesAt,landAt,roadsAt} from '../src/timeline/environment';

// Owner request 2026-12-22: Курочкина–Большая Октябрьская, Текстильщиков, the road to the Desna;
// ТРИНИТИ/ЦКИТ/School 5 fences and the second garage row at Юбилейная 5–7.
const data=raw as unknown as WorldData;
const building=(id:string)=>data.buildings.find(b=>b.id===id)!;
const stages=(id:string)=>[1985,2005,2025].map(y=>stageAt(building(id),y));

describe('Курочкина / Большая Октябрьская / Текстильщиков / road to the Desna (2026-12-22)',()=>{
 it('extends the map north to the Desna approach',()=>{
  expect(data.meta.bounds[3]).toBeGreaterThan(3700);
  expect(data.meta.bounds[0]).toBeLessThan(-400);
  for(const name of ['улица Полковника Милиции Курочкина','Большая Октябрьская улица','улица Текстильщиков','М-1 «Беларусь» – Крёкшино – Троицк'])
   expect(data.roads.some(r=>r.name===name&&r.points.some(p=>p[1]>2100))).toBe(true);
 });
 it('dates the houses by era from photographs',()=>{
  expect(stages('osm-way-672827308')).toEqual(['complete','complete','absent']); // water tower, demolished 2010
  expect(stages('osm-way-502705887')).toEqual(['absent','construction','complete']); // Е-39 к1 frame
  expect(stages('osm-way-90924485')[0]).toBe('absent'); // Курочкина 5
  expect(stages('new-tx-detsad')).toEqual(['complete','absent','absent']); // factory kindergarten
  expect(stages('new-kw-gsk-1984-0')).toEqual(['complete','absent','absent']); // garages on the later В37/В38 site
  expect(stages('osm-way-40077374')).toEqual(['complete','complete','complete']); // В-30
 });
 it('has no roundabout at Фабричная площадь before 2018 but a plain junction',()=>{
  const ring=['osm-way-1087036952','osm-way-1370365062','osm-way-1370365063','osm-way-1370365064','osm-way-1370365065'];
  for(const year of [1985,2005] as const){
   const ids=new Set(roadsAt(data,year).map(r=>r.id));
   expect(ring.some(id=>ids.has(id))).toBe(false);
   expect(roadsAt(data,year).some(r=>r.id.startsWith('kz-wedge-north-path')&&r.kind==='residential')).toBe(true);
  }
  expect(new Set(roadsAt(data,2025).map(r=>r.id)).has('osm-way-1087036952')).toBe(true);
 });
 it('keeps the 1975 war memorial on Текстильщиков in every era',()=>{
  const memorial=data.environment!.objects.filter(o=>o.kind==='monument');
  expect(memorial.length).toBe(1);
  expect([memorial[0].from,memorial[0].to]).toEqual([1985,2025]);
 });
 it('adds dated woodland without planting a forest twice',()=>{
  const added=data.land.filter(l=>l.id.startsWith('kz-'));
  expect(added.length).toBeGreaterThan(0);
  expect(landAt(data,1985).filter(l=>l.id.startsWith('kz-')).length).toBeGreaterThanOrEqual(landAt(data,2025).filter(l=>l.id.startsWith('kz-')).length);
 });
});

describe('fences and garages (owner 2026-12-22)',()=>{
 it('walls ТРИНИТИ: concrete panels on the avenue, metal bars on Калужское in 2005/2025',()=>{
  const triniti=(y:1985|2005|2025)=>fencesAt(data,y).filter(f=>f.id.startsWith('kz-fences-fence')&&f.points.some(p=>p[1]>1000));
  for(const y of [1985,2005,2025] as const){
   expect(triniti(y).some(f=>f.style==='po2')).toBe(true);
   expect(triniti(y).some(f=>f.style==='concrete')).toBe(true);
  }
  expect(triniti(2025).some(f=>f.style==='picket'&&f.points.some(p=>p[0]>1900))).toBe(true);
  expect(triniti(1985).every(f=>f.style!=='picket')).toBe(true);
 });
 it('gives ЦКИТ (Юбилейная 7) its photographed bar fence on the street side after 1985',()=>{
  const ids=(y:1985|2005|2025)=>fencesAt(data,y).map(f=>f.id);
  expect(ids(1985)).toContain('po2-fence-138973018');
  expect(ids(2025)).not.toContain('po2-fence-138973018');
  const street=fencesAt(data,2025).find(f=>f.style==='picket'&&f.color==='#2f8a6a')!;
  expect(street.gaps?.length).toBe(1);
 });
 it('draws the same School 5 rod fence in 1985 and 2005',()=>{
  const a=fencesAt(data,1985).find(f=>f.id==='school-fence-osm-relation-2611805-0')!;
  const b=fencesAt(data,2005).find(f=>f.id==='school5-rod-fence-2005')!;
  expect([a.style,a.height,a.color]).toEqual([b.style,b.height,b.color]);
  // Same line; 1985 adds openings where its own 1985 paths cross.
  expect(a.points).toEqual(b.points);
  for(const g of b.gaps??[])expect(a.gaps).toContainEqual(g);
 });
 it('has two garage rows between Юбилейная 5 and 7 in every era',()=>{
  for(const y of [1985,2005,2025]){
   expect(stageAt(building('osm-way-44104662'),y)).toBe('complete');
   expect(stageAt(building('new-fz-gsk3-nw-row'),y)).toBe('complete');
  }
 });
});
