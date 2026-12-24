import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {roadsAt,landAt} from '../src/timeline/environment';
import ext from '../data/raw/osm/pushkovykh-2025.json';

const data=raw as unknown as WorldData;
const area=(p:[number,number][])=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2);
describe('owner-stated network and woodland backfill (2026-12-08)',()=>{
 it('carries most of the 2025 path network to 1985 but not routes of later districts',()=>{
  const y85=roadsAt(data,1985),y25=roadsAt(data,2025);
  expect(y85.length/y25.length).toBeGreaterThan(.47); // was .5: Ватутинки and Городская improved many drives that are only contemporary (2026-12-24); was .55: Солнечный and ФИАН added many streets and drives that are only contemporary (2026-12-24)
  expect(y85.filter(r=>r.periods?.find(p=>p.year===1985)?.evidence.includes('owner-1985-paths-2026')).length).toBeGreaterThan(200);
  expect(y85.some(r=>r.kind==='cycleway')).toBe(false);
 });
 it('gives the paved extension streets the shared kerbed profile in 2025',()=>{
  const ids=new Set((ext as {elements:{type:string;id:number}[]}).elements.map(e=>'osm-way-'+e.id));
  const paved=roadsAt(data,2025).filter(r=>ids.has(r.id.split('-scope-')[0])&&['residential','living_street','secondary','tertiary'].includes(r.kind));
  expect(paved.length).toBeGreaterThan(10);for(const r of paved)expect(r.crossSection?.kerbSides,r.id).toEqual(['left','right']);
 });
 it('shows more woodland in 2005 than in 2025 and keeps the dated 2005 clearing',()=>{
  const wood=(y:1985|2005|2025)=>landAt(data,y).filter(l=>['wood','forest'].includes(l.kind));
  expect(wood(2005).length).toBeGreaterThan(wood(2025).length);
  const carried=wood(2005).filter(l=>l.id.endsWith('-2005'));expect(carried.length).toBeGreaterThan(5);
  for(const l of carried){expect(l.id.startsWith('osm-')).toBe(true);expect(area(l.points as [number,number][])).toBeGreaterThan(0);}
 });
});
