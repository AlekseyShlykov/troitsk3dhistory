import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {fencesAt} from '../src/timeline/environment';
import {fenceRuns} from '../src/environment/fences';

const data=raw as unknown as WorldData;
describe('PO-2 fences around institutes and the boiler house (owner 2026-12-09)',()=>{
 it('closes each territory with PO-2 panels and leaves gates where routes enter',()=>{
  const po2=fencesAt(data,2025).filter(f=>f.style==='po2');
  expect(po2.map(f=>f.id).sort()).toEqual(['po2-fence-138973018','po2-fence-161888583','po2-fence-45855028','po2-fence-45862884','po2-fence-47028373']);
  for(const f of po2){expect(f.height).toBe(2);expect(f.evidence).toContain('owner-po2-fences-2026');expect(fenceRuns(f).length).toBeGreaterThan(0);}
  expect(po2.find(f=>f.id==='po2-fence-47028373')!.gaps!.length).toBeGreaterThan(0);
 });
 it('extends the map to Kaluzhskoe shosse',()=>{
  expect(data.meta.bounds[2]).toBeGreaterThan(1700);
  expect(data.roads.filter(r=>r.name==='Калужское шоссе').some(r=>r.points.some(p=>p[1]>900))).toBe(true);
 });
});
