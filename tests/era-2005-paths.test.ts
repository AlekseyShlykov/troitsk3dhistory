import {describe,it,expect} from 'vitest';
import {designed} from './helpers/connectors';
import raw from '../public/data/world.json';
import west from '../data/raw/osm/mkr-v-west-2025.json';
import spec from '../data/overrides/era-2005-paths.json';
import quarter from '../data/overrides/institutes-2026-12-24/solnechny.json';
import science from '../data/overrides/institutes-2026-12-24/nauchnye.json';
import highway from '../data/overrides/mkr-v-fabrika-2026-12-23/highway.json';
import {junction} from '../data/overrides/district-review.json';
import boulevard from '../data/overrides/sirenevy-boulevard.json';
import type {WorldData} from '../src/world/types';
import {roadsAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
describe('owner-stated 2005 path network',()=>{
 it('shows almost all of the 2025 network in 2005 with explicit later owner exceptions for1985',()=>{
  // The 2026-12-22 northern extension (z > 1790) is dated route by route from photographs, not by the owner statement.
  // The forest between мкр В and the old map (2026-12-22, evening) is dated route by route as well.
  // So are the new walks and drives of the Академическая площадь quarter (2026-12-23).
  // The institute walk, approaches and field paths have independent dates.
  // Lines along Калужское шоссе that the review of its two sides withdrew: 2005 had one carriageway (2026-12-23).
  // Routes of the institutes, Физическая, Научная and Черенкова are dated by the aerials of 1984 and 2004–2007 (2026-12-24).
  const dated=(r:{periods?:{evidence:string[]}[]})=>r.periods?.some(p=>p.evidence.some(id=>/^(in|gd)-/.test(id)));
  const gap=new Set([...west.elements.map(e=>'osm-way-'+e.id),...highway.roads.filter(r=>'remove' in r).flatMap(r=>r.ids)]);
  const ids=(year:1985|2005|2025)=>new Set(roadsAt(data,year).filter(r=>r.points.some(p=>p[1]<1790)&&!gap.has(r.id.split('-scope-')[0])&&!r.id.startsWith('gf-')&&!r.id.startsWith('district22-')&&!r.id.startsWith('quarter-')&&!dated(r)).map(r=>r.id));
  const y2005=ids(2005),y2025=ids(2025);
  expect([...y2025].filter(id=>y2005.has(id)).length/y2025.size).toBeGreaterThan(.85);
  // The owner statement holds except where the aerial of 2004–2007 shows forest: streets and yards of the later quarter.
  const later=new Set(quarter.roads.filter(r=>'remove' in r&&r.eras.includes(2005)).flatMap(r=>r.ids??[]).concat(science.roads.filter(r=>'remove' in r&&r.eras.includes(2005)).flatMap(r=>r.ids??[]))),all2005=new Set(roadsAt(data,2005).map(r=>r.id));
  for(const id of spec.include)expect(all2005.has(id),id).toBe(!junction.modernOnly.includes(Number(id.split('-').at(-1)))&&!later.has(id));
  // Owner-stated 1985 backfill (2026-12-08) is separate; the historical 1985 set is unchanged.
  const backfill=(r:{periods?:{year:number;evidence:string[]}[]})=>r.periods?.find(p=>p.year===1985)?.evidence.includes('owner-1985-paths-2026');
  expect(roadsAt(data,1985).filter(r=>!backfill(r)&&!r.id.startsWith('district22-')&&!r.id.startsWith('street-review-')&&!r.id.startsWith('grove-october8-sirenevy15-')&&r.id!=='osm-way-144338105'&&!r.id.startsWith('st-')&&!r.periods?.find(p=>p.year===1985)?.evidence.some(id=>/^(kw|kn|tx|dr|fz|gf|aq|mv|in|gd)-/.test(id)))).toHaveLength(94); // −1 re-dated with Городская (2026-12-24); −6 now dated by the satellite image of 1984 (2026-12-24); 2026-12-22 review routes are dated by their own photographs; // +13 лесных троп с продолжениями по просекам (22 декабря). st-: 8 photo-dated paths of the five-street review (2026-12-19); +Пушковых, Лесная and the Пионерская field road dated by 1977–86 photos and the 1984 aerial; removed the modern split at the southern junction; +Октябрьский NE stretch (PastVu 1984); +4 avenue ways, the turn north and its exit to Большая Октябрьская (aerial 1984, 2026-12-18)
  // +school field path, School 5 approach (dated photos) and the owner forest link (2026-12-15); +Kindergarten 3 east gate walk and Kindergarten 6 drive, loop and wicket path (photos 1975–1987, 2026-12-16)
  expect(roadsAt(data,1985).filter(r=>r.id.startsWith('street-review-'))).toHaveLength(4);
 });
 it('keeps explicit exclusions and never backdates cycleways',()=>{
  const y2005=new Set(roadsAt(data,2005).map(r=>r.id));
  for(const e of spec.exclude)expect(y2005.has(e.id),e.id).toBe(false);
  expect(roadsAt(data,2005).some(r=>r.kind==='cycleway')).toBe(false);
 });
 it('reuses the 2025 geometry and records the owner statement',()=>{
  for(const r of roadsAt(data,2005).filter(r=>spec.include.includes(r.id))){
   if(r.periods!.find(p=>p.year===2005)!.evidence.some(id=>/^(aq|mv|in)-|^kg1-west-fence/.test(id)))continue; // redrawn from panoramas of 2010–2012 and the aerial of 2004–2007, by the White House from photographs of about 1990 and 1998
   const p=r.periods!.find(p=>p.year===2005)!,modern=r.periods!.find(p=>p.year===2025);
   if(!modern)continue; // replaced in 2025 by the pavement along the rebuilt highway (2026-12-23)
   expect(p.evidence).toContain('owner-2005-paths-2026');expect(p.confidence).toBe('inferred');
   const mapped=modern.points?designed(r,2025):data.roads.concat(data.environment!.paths??[]).find(x=>x.id===r.id)!.points;
   // Before the fountain the secondary walk continued past the flower beds.
   if([...junction.arms,junction.east].some(key=>r.id==='osm-way-'+key))expect(p.evidence).toContain('d16-1613573');
   else if(r.id===boulevard.round)expect(designed(r,2005)).toEqual(boulevard.earlyJunction);
   else if(r.id===boulevard.side)expect(designed(r,2005)).toEqual([...mapped.slice(0,-2),...boulevard.earlyApproach]);
   // Before Kvant (2007) only the stub to the autobase gate existed (market review 2026-12-15).
   else if(r.id==='osm-way-521736544')expect(designed(r,2005)).toEqual([[401.2,979.3],[412,970.4],[417,969]]);
   else expect(designed(r,2005)).toEqual(mapped);
   expect(['paving_stones','sett','paved']).not.toContain(r.surface);
  }
 });
});
