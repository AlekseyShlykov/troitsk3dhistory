import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import type {WorldData} from '../src/world/types';
import {stageAt} from '../src/timeline/snapshot';
import {towerDetailAt} from '../src/buildings/tower';
import {roadsAt} from '../src/timeline/environment';

const data=raw as unknown as WorldData;
const get=(id:string)=>data.buildings.find(b=>b.id===id)!;
describe('Pushkovykh extension (2026-12-08)',()=>{
 it('adds the far side of Oktyabrsky and the Central/Shkolnaya quarter up to Pushkovykh',()=>{
  for(const a of ['Октябрьский проспект, 9','Октябрьский проспект, 13','Октябрьский проспект, 17','Школьная улица, 1','Школьная улица, 8','Центральная улица, 7','улица Пушковых, 1','Лесная улица, 2'])
   expect(data.buildings.some(b=>b.address===a),a).toBe(true);
  // Both closed rings of the Oktyabrsky 15 relation become separate blocks.
  expect(data.buildings.filter(b=>b.address==='Октябрьский проспект, 15').map(b=>b.id).sort()).toEqual(['osm-relation-17704099','osm-way-44104655']);
 });
 it('reuses existing models before authoring new ones',()=>{
  for(const id of ['osm-way-44104635','osm-way-44104636','osm-way-44104679','osm-way-44104689']){
   const b=get(id);expect(b.lowPanelAsset!.value.id).toBe('input-render-low-panel');expect(b.entrances!.value).toHaveLength(b.lowPanelAsset!.value.sections);
  }
  for(const id of ['osm-way-44104649','osm-way-44104651','osm-way-44104652','osm-relation-17704099','osm-way-44104655']){
   expect(towerDetailAt(get(id),2025)!.basis).toBe('october4');expect(towerDetailAt(get(id),2005)).toBeUndefined();
  }
 });
 it('replaces the procedural five-storey default with panorama storeys and keeps unresolved presence honest',()=>{
  expect(get('osm-way-137960410').floors.value).toBe(1);expect(get('osm-way-144276424').floors.value).toBe(3);
  expect(data.buildings.filter(b=>b.floors.confidence==='procedural'&&b.address!=='Unidentified building'&&b.kind!=='garages'&&b.kind!=='garage').filter(b=>b.floors.value===5).map(b=>b.id)).not.toContain('osm-way-138205282');
  // Sports palace: visible in 2010 but not low-rise and undated -> 2025 only.
  expect(stageAt(get('osm-way-144276424'),2005)).toBe('absent');
  expect(stageAt(get('osm-way-137960410'),2005)).toBe('complete');expect(stageAt(get('osm-way-137960410'),1985)).toBe('absent');
  expect(stageAt(get('osm-way-83914109'),1985)).toBe('complete');
 });
 it('carries the extension paths into 2005 except cycleways and keeps the far forest out',()=>{
  const y2005=new Set(roadsAt(data,2005).map(r=>r.id));
  expect(y2005.has('osm-way-27945844')).toBe(true);
  expect(data.land.some(l=>l.id==='osm-way-40075528')).toBe(false);
 });
 it('follows the house registry for years, storeys and pre-renovation houses',()=>{
  expect(get('osm-way-44104649').floors.value).toBe(16);expect(get('osm-way-44104649').completed.value).toBe(1990);
  expect(stageAt(get('osm-way-44104649'),1985)).toBe('absent');expect(stageAt(get('osm-way-44104649'),2005)).toBe('complete');
  expect(get('osm-way-138114946').completed.value).toBe(2000);expect(get('osm-way-138114946').floors.value).toBe(9);
  expect(get('osm-way-144276424').completed.value).toBe(2007);
  expect(stageAt(get('osm-way-137989347'),1985)).toBe('complete');
  for(const n of ['3','5']){const old=get(`history-sportivnaya-${n}-1-515`);
   expect(old.series.value).toContain('1-515');expect(stageAt(old,1985)).toBe('complete');expect(stageAt(old,2005)).toBe('complete');expect(stageAt(old,2025)).toBe('absent');}
  expect(stageAt(get('osm-way-44104660'),2005)).toBe('absent');
 });
});
