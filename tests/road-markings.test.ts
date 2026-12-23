import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {markingsAt,crossingsAt} from '../src/environment/road-markings';
import {roadsAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
describe('panorama-reviewed road paint',()=>{
 it('paints the main streets in 2025 and 2005, and only the highway in 1985',()=>{
  const named=(y:1985|2005|2025)=>new Set(markingsAt(data,y).map(m=>data.roads.find(r=>r.id===m.route)?.name));
  for(const n of ['Солнечная улица','Октябрьский проспект','Центральная улица','Калужское шоссе'])expect(named(2025).has(n),n).toBe(true);
  expect(named(2005).has('Октябрьский проспект')).toBe(true);
  // Photographs of 1978–1981 show a worn dashed line on Калужское шоссе; the town streets have none.
  expect([...named(1985)]).toEqual(['Калужское шоссе']);
  expect(markingsAt(data,1985).every(m=>m.center==='dashed'&&!m.edges)).toBe(true);
  for(const m of markingsAt(data,2025)){expect(roadsAt(data,2025).some(r=>r.id===m.route),m.route).toBe(true);expect(m.evidence.some(e=>e==='road-marking-panoramas-2026'||/^(aq|mv)-/.test(e)),m.route).toBe(true);}
 });
 it('places OSM zebra crossings on vehicle roads',()=>{
  expect(crossingsAt(data,2025).length).toBeGreaterThan(20);
  expect(crossingsAt(data,1985)).toHaveLength(0);
  for(const c of crossingsAt(data,2025))expect(c.length).toBeGreaterThan(3);
 });
});
