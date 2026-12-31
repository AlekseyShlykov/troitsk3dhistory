import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import audit from '../data/processed/historical/building-presence-audit.json';
import oldInventory from '../data/generated/1985/inventory.json';
import middleInventory from '../data/generated/2005/inventory.json';
import modernInventory from '../data/generated/2025/inventory.json';
import {stageAt,snapshot} from '../src/timeline/snapshot';
import type {Building,WorldData} from '../src/world/types';
const data=raw as unknown as WorldData;
const get=(id:number)=>data.buildings.find(b=>b.osmId===id)!;
const unknown=():Building=>({...data.buildings[0],observedPeriods:undefined,presencePeriods:undefined,
 completed:{value:null,confidence:'unknown',evidence:[]},started:{value:null,confidence:'unknown',evidence:[]},
 demolished:{value:null,confidence:'unknown',evidence:[]},states:[]});
describe('positive historical building presence',()=>{
 it('agrees between the runtime, Python audit and exported inventories for all buildings',()=>{
  expect(audit.rows).toHaveLength(data.buildings.length*3);
  for(const row of audit.rows)expect(stageAt(data.buildings.find(b=>b.id===row.id)!,row.year),row.id+' '+row.year).toBe(row.stage);
  for(const [year,inventory] of [[1985,oldInventory],[2005,middleInventory],[2025,modernInventory]] as const)
   expect(snapshot(data,year).map(b=>b.id).sort()).toEqual(inventory.map(b=>b.id).sort());
  // 2026-12-08: Детский мир construction stage in 1985; 2010/2012 panorama audit and owner low-rise rule in 2005.
  // +2026-12-08 owner presence in every era (Central 30A, TP 502, kindergartens, gymnasium) and the new TP 502 record.
  // Six temporary garages, plus the 1985 hospital frame or the 2005 post and sculpture.
  // Two contemporary sites stand in for the photographed Продукты and Ромашка stores.
  expect(snapshot(data,1985)).toHaveLength(924);expect(snapshot(data,2005)).toHaveLength(2157); // +1 Центральная 5 in 1985 (GitHub issue 2, 2026-12-30). +243/+790/+1251 Городская, Калужское шоссе, ТРИНИТИ and «Заречье» up to the garages (2026-12-24, evening). Before that +433/+911/+917 мкр В, Нагорная, Парковая, factory, private streets, highway and the institutes (2026-12-23, 2026-12-24); +1/+21/+8 Академическая площадь quarter: pump stations, garages, pavilions, 42Б, library wing (2026-12-23). +9/+27/+36 мкр В west of Курочкина and the ski base (2026-12-22, evening); +96/+103/+168 Курочкина–Десна review 2026-12-22
  // +2026-12-19 five-street photo review
  expect(snapshot(data,2025)).toHaveLength(2724); // +1 brick store of the kindergarten by the White House (GitHub issue 1, 2026-12-30); see 2026-12-24 above; +8 Академическая площадь quarter (2026-12-23). +36 мкр В west of Курочкина and the forest (2026-12-22, evening). +Школьная 1 unfinished shell (2026-12-19). +25 Октябрьский NE (2026-12-18). 2026-12-16 Сиреневый 1: one-storey «Продукты» in 1985, south hall 2005/2025, 1Б pavilion 2005, 1В only 2025.
  // 2026-12-16 kindergartens and pool: Сиреневый 4/9 and Юбилейная 1 verandas, annexes, links, halls; pool, 11А/11Б kiosk and huts.
  // // +Центральная 28 stage 1985, Сиреневый 1 south annex 2005/2025, 1999 kiosk 2005;
  // 2026-12-16: polyclinic, administration, Сиреневый 8, children's clinic (site 1985), boiler halls/stacks; clinic yard huts, arch, plant sheds 2025.
  // 2026-12-15: School 3 in 1985/2005, School 1 outbuildings, market kiosks, autobase sheds 2005, stadium stand 2005/2025
 });
 it('does not turn missing dates or a bare era allowlist into historical existence',()=>{
  const b=unknown();
  expect(stageAt(b,1985)).toBe('absent');expect(stageAt(b,2005)).toBe('absent');expect(stageAt(b,2025)).toBe('complete');
  b.observedPeriods=[1985,2005,2025];expect(stageAt(b,1985)).toBe('absent');
  b.completed={value:1970,confidence:'unknown',evidence:['osm']};expect(stageAt(b,1985)).toBe('absent');
  b.completed={value:1970,confidence:'verified',evidence:[]};expect(stageAt(b,1985)).toBe('absent');
 });
 it('retains dated sightings without inventing a completion date or ignoring explicit exclusions',()=>{
  const b=unknown();b.presencePeriods=[{year:2005,confidence:'inferred',evidence:['dated-photo']}];
  expect(stageAt(b,1985)).toBe('absent');expect(stageAt(b,2005)).toBe('complete');expect(b.completed.value).toBeNull();
  b.presencePeriods[0].confidence='unknown';expect(stageAt(b,2005)).toBe('absent');
  b.states=[{from:1984,to:2005,stage:'complete',confidence:'inferred',evidence:['dated-plan']}];
  expect(stageAt(b,1985)).toBe('complete');b.observedPeriods=[2025];expect(stageAt(b,1985)).toBe('absent');
  b.observedPeriods=undefined;b.states[0].evidence=[];expect(stageAt(b,1985)).toBe('absent');
 });
 it('uses the upper date bound and includes the reported completion year',()=>{
  const b=unknown();b.completed={value:{earliest:1984,latest:1986},confidence:'inferred',evidence:['passport']};
  expect(stageAt(b,1985)).toBe('absent');expect(stageAt(b,1986)).toBe('complete');
  for(const [id,year] of [[44104640,1985],[41902198,1985],[47450705,2005]] as const)expect(stageAt(get(id),year)).toBe('complete');
 });
 it('keeps supported civic buildings and removes unconfirmed contemporary volumes from old scenes',()=>{
  expect(get(47450739).completed.value).toBe(1995);
  expect(stageAt(get(47450739),1985)).toBe('construction');expect(stageAt(get(47450739),2005)).toBe('complete');
  for(const id of [41902202,41902204,44104678])for(const year of [1985,2005])expect(stageAt(get(id),year)).toBe('complete');
  expect(stageAt(get(144276426),1985)).toBe('absent');expect(stageAt(get(144276426),2005)).toBe('complete');
  expect(stageAt(get(258625152),1985)).toBe('complete');expect(stageAt(get(258625152),2005)).toBe('complete');
  // Undated contemporary volumes stay out of 1985. In 2005 they appear only with a 2010/2012
  // panorama observation or the owner's low-rise statement, never from an invented date.
  for(const id of [44104601,44104626,503207700,1139282793,1139282794]){
   // Central 30A is shown in every era by owner statement (2026-12-08).
   expect(stageAt(get(id),1985),id+' 1985').toBe(id===44104626?'complete':'absent');
   expect(stageAt(get(id),2025)).toBe('complete');expect(get(id).completed.value).toBeNull();
  }
  for(const id of [503207700])expect(stageAt(get(id),2005),id+' 2005').toBe('absent');
  // Both ИСАН houses are on the satellite image of 1984 and the aerial of 2004–2007 (2026-12-24).
  for(const id of [161888574,161888576])for(const y of [1985,2005] as const)expect(stageAt(get(id),y),id+' '+y).toBe('complete');
  for(const id of [44104601,44104626,1139282793,1139282794]){
   expect(stageAt(get(id),2005),id+' 2005').toBe('complete');
   expect(get(id).presencePeriods!.find(p=>p.year===2005)!.evidence.some(e=>['building-panorama-audit-2026','owner-2005-low-rise-2026','owner-presence-all-eras-2026','in-etomesto-2007'].includes(e))).toBe(true);
  }
  for(const id of [44104622,44104623,44104627,44104628,44104643])expect(stageAt(get(id),1985)).toBe('absent');
  // 2026-12-15: Центральная 28 stands in a 1984–85 PastVu view (completed 1987) → under construction in 1985.
  expect(stageAt(get(44104629),1985)).toBe('construction');expect(stageAt(get(44104629),2005)).toBe('complete');
  expect(stageAt(get(138973020),2005)).toBe('absent');
 });
});
