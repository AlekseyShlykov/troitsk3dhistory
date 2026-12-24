import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import review from '../data/processed/evidence/three-streets-era-review-2026-12-10.json';
import type {Building,WorldData} from '../src/world/types';
import {applyPresentation,buildingFinishAt,buildingModelsAt,presentationAt} from '../src/buildings/presentation';
import {buildingHTML} from '../src/historical-inspector/inspector';
import {buildingProfile} from '../src/buildings/profile';
import {eraGeometry,eraPalette} from '../src/buildings/era-model';
import {installElevation} from '../src/world/elevation';
import {stageAt} from '../src/timeline/snapshot';
const data=raw as unknown as WorldData,get=(id:string)=>data.buildings.find(b=>b.id===id)!;
installElevation(dem as never);
describe('separate visual interpretation for the three reviewed streets',()=>{
 it('retains actual capture years, source URLs and obscured targets in the complete address scope',()=>{
  const views=review.buildings.flatMap(b=>b.views);
  expect(review.buildings).toHaveLength(40);expect(views).toHaveLength(194);
  expect(new Set(views.map(v=>v.oid)).size).toBe(127);
  // Kindergarten 6 sheds and verandas (reference-kg1-*) come from the 2026-12-16 kindergarten photo review.
  // Former Спортивная 1 and the wooden museum come from the separate 2026-12-19 five-street review.
  // Пушковых, 12 is the institute ТРИНИТИ, dated by its own photographs and aerials (2026-12-24).
  // The polyclinic X-ray cabin got its address in the separate 2026-12-16 civic photo review.
  for(const b of data.buildings.filter(b=>/^(Юбилейная улица|Спортивная улица|улица Пушковых),/.test(b.address)&&b.id!=='osm-way-522080889'&&!/^улица Пушковых, 12(с|$)/.test(b.address)&&!b.id.startsWith('reference-kg1-')&&!/^history-sportivnaya-(1-1-447|museum-1949)$/.test(b.id)))expect(review.buildings.some(r=>r.id===b.id),b.id).toBe(true);
  for(const v of views){expect(new Date(v.captured*1000).getUTCFullYear()).toBe(v.year);expect(v.url).toContain(v.oid);expect(v.era===2005?[2010,2012].includes(v.year):[2024,2025].includes(v.year)).toBe(true);}
  expect(review.buildings.every(b=>!b.exactAllSideCountsVerified)).toBe(true);
 });
 it('applies thirteen supported2005 models without changing geography/dates/presence or mutating input',()=>{
  const original=JSON.stringify(data),models=buildingModelsAt(data,2005),periods=models.filter(b=>review.buildings.some(r=>r.id===b.id)&&!presentationAt(b,2005)?.evidence.some(e=>e.startsWith('gd-'))&&presentationAt(b,2005));expect(periods).toHaveLength(15); // +polyclinic brick period and Kindergarten 6 brick period (2026-12-16 reviews)
  for(const b of periods){
   const source=get(b.id),p=presentationAt(b,2005)!;
   expect([2010,2012]).toContain(p.observedYear);expect(p.confidence).toBe('inferred');expect(p.evidence.length).toBeGreaterThan(0);
   expect(b.footprint).toEqual(source.footprint);expect(b.completed).toEqual(source.completed);expect(b.observedPeriods).toEqual(source.observedPeriods);
   expect(buildingFinishAt(source,2005).wallColor).toBe(b.appearance?.value.facadeColor);expect(buildingFinishAt(b,2005).materialYear).toBe(2005);
   expect(buildingProfile(b).levels).toHaveLength(b.floors.value+1);
   if(b.eraModel){const g=eraGeometry(b,2005)!;const palette=eraPalette(b.eraModel.value,2005);for(const [key,buf] of g.buffers){expect(palette[key],b.id+key).toBeDefined();expect(buf.p.length).toBeGreaterThan(0);expect(buf.p.every(Number.isFinite)).toBe(true);expect(buf.n.every(Number.isFinite)).toBe(true);expect(Math.max(...buf.i)).toBeLessThan(buf.p.length/3);}}
  }
  expect(JSON.stringify(data)).toBe(original);
 });
 it('blocks geography/chronology fields in visual input and ignores unsupported periods',()=>{
  const b:Building=structuredClone(get('osm-way-27950159')),p=b.presentationPeriods!.find(p=>p.year===2005)!;
  Object.assign(p.model,{footprint:[[0,0],[1,0],[0,1]],completed:{value:1800},presencePeriods:[],observedPeriods:[]});
  const model=applyPresentation(b,2005);expect(model.footprint).toEqual(b.footprint);expect(model.completed).toEqual(b.completed);expect(model.observedPeriods).toEqual(b.observedPeriods);expect(model.civic??undefined).toBeUndefined();
  p.confidence='unknown';expect(applyPresentation(b,2005)).toBe(b);p.confidence='inferred';p.evidence=[];expect(applyPresentation(b,2005)).toBe(b);
 });
 it('changes the actual old cladding/frames/roof and keeps unresolved targets explicit',()=>{
  const admin=get('osm-way-27950159'),old=applyPresentation(admin,2005);
  // 2026-12-16 photo review: render before the 2012–15 tile recladding.
  expect(buildingFinishAt(old,2005).wallColor).toBe('#e8e7e0');expect(admin.appearance!.value.facadeColor).toBe('#d6d0c3');
  const shop=get('osm-way-137447157');expect(eraPalette(applyPresentation(shop,2005).eraModel!.value,2005).frame.color).not.toBe(eraPalette(shop.eraModel!.value,2025).frame.color);
  const club=get('osm-way-137447155');expect(eraPalette(applyPresentation(club,2005).eraModel!.value,2005).roof.color).not.toBe(eraPalette(club.eraModel!.value,2025).roof.color);
  const kiosk=applyPresentation(get('osm-way-520811701'),2005);expect(kiosk.eraModel!.value.parts.some(p=>p.kind==='profile-wall')).toBe(true);expect(eraPalette(kiosk.eraModel!.value,2005).red.color).toBe('#5a544c');
  expect(presentationAt(get('osm-way-39621940'),2005)!.observedYear).toBe(2010);expect(presentationAt(admin,1985)!.observedYear).toBe(1986);
  const html=buildingHTML(old,data.evidence,2005);expect(html).toContain('референсу 2010 года');expect(html).toContain('не доказывает неизменность до 2005');expect(html).toContain('yandex.ru/maps');
 });
 it('corrects the annex to two storeys, retains measured-coordinate geography and marks8 as a proxy',()=>{
  const b=get('osm-way-426138916');expect(b.floors.value).toBe(2);expect(buildingProfile(b).bodyHeight).toBeCloseTo(7.5);expect(b.height.confidence).toBe('inferred');
  const eight=get('manual-pushkovykh-8');expect(stageAt(eight,2005)).toBe('complete');expect(stageAt(eight,1985)).toBe('absent');expect(eight.completed.value).toBeNull();
  for(const [id,n] of [['osm-way-39621940',4],['osm-way-27950159',4],['osm-way-44104667',2],['osm-way-40478057',5]] as const)expect(get(id).floors.value).toBe(n);
  expect(get('osm-way-40478057').entrances!.value).toHaveLength(6);
 });
});
