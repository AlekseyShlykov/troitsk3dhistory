import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import {stageAt} from '../src/timeline/snapshot';
import {landAt,roadsAt} from '../src/timeline/environment';
import {inLand} from '../src/world/math';
import type {WorldData,Point} from '../src/world/types';

const data=raw as unknown as WorldData;
const years=[1985,2005,2025] as const;
const building=(id:string)=>data.buildings.find(b=>b.id===id)!;
const wooded=(p:Point,y:1985|2005|2025)=>landAt(data,y).some(l=>['wood','forest'].includes(l.kind)&&inLand(p,l));

describe('лес между мкр В и старой частью карты',()=>{
 it('лес стоит во всех эпохах, поле к северу заросло только к 2025 году',()=>{
  for(const y of years)expect(wooded([-200,2100],y),String(y)).toBe(true);
  expect(wooded([-150,2600],1985)).toBe(false);
  expect(wooded([-150,2600],2005)).toBe(false);
  // Молодая рядовая посадка 1985 и 2005 годов отдельно от зрелого леса.
  for(const y of [1985,2005] as const)expect(landAt(data,y).some(l=>l.id.startsWith('gf-wood-young-')&&l.stand!=='mature'&&inLand([-150,2450],l))).toBe(true);
  expect(landAt(data,2025).some(l=>l.id.startsWith('gf-wood-main-')&&l.stand==='mature'&&inLand([-150,2450],l))).toBe(true);
 });
 it('лыжная база: старый дом в 2005 году, новый павильон в 2025 году',()=>{
  expect(years.map(y=>stageAt(building('new-gf-old-ski-lodge'),y))).toEqual(['absent','complete','absent']);
  expect(years.map(y=>stageAt(building('osm-way-515838962'),y))).toEqual(['absent','absent','complete']);
  expect(years.map(y=>stageAt(building('osm-way-287938845'),y))).toEqual(['absent','complete','complete']);
 });
 it('дома мкр В к западу от Курочкина стоят по годам постройки и получили адреса',()=>{
  const b=building('osm-way-40078857');
  expect(b.address).toBe('микрорайон В, 3');
  expect(years.map(y=>stageAt(b,y))).toEqual(['complete','complete','complete']);
  expect(years.map(y=>stageAt(building('osm-way-144524977'),y))).toEqual(['absent','absent','complete']);
  expect(stageAt(building('osm-way-1151933975'),2025)).toBe('complete');
 });
 it('тропы: лыжные круги грунтовые во всех эпохах, асфальтовая дорожка только в 2025 году',()=>{
  for(const y of years){
   const loop=roadsAt(data,y).find(r=>r.id==='osm-way-96992619');
   expect(loop?.surface,String(y)).toBe('dirt');
  }
  expect(roadsAt(data,2005).some(r=>r.id==='osm-way-82303086')).toBe(false);
  expect(roadsAt(data,2025).find(r=>r.id==='osm-way-82303086')?.surface).toBe('asphalt');
  expect(roadsAt(data,2025).some(r=>r.id==='gf-trail-powerline-dirt-road')).toBe(true);
  expect(roadsAt(data,2005).some(r=>r.id==='gf-trail-powerline-dirt-road')).toBe(false);
  expect((data.environment!.objects??[]).filter(o=>o.id.startsWith('gf-footway-82303086-bench-')).length).toBeGreaterThan(5);
 });
});
