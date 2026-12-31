import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import review from '../data/processed/evidence/sportivnaya-facades-2026-12-10.json';
import models from '../data/overrides/sportivnaya-facades.json';
import oldPanel from '../data/overrides/low-panel-models.json';
import type {Building,WorldData,Point} from '../src/world/types';
import {installElevation} from '../src/world/elevation';
import {buildingDatum,buildingProfile} from '../src/buildings/profile';
import {eraGeometry} from '../src/buildings/era-model';
import {stageAt} from '../src/timeline/snapshot';

installElevation(dem as never);
const data=raw as unknown as WorldData,get=(id:string)=>data.buildings.find(b=>b.id===id)!;
describe('Sportivnaya facade review',()=>{
 it('accounts for every modeled street address and records the unlocated former1 explicitly',()=>{
  // The five-street review of 2026-12-19 located the former №1 (history-sportivnaya-1-1-447, from 1985 photographs and
  // the 1984 USGS image) and the 1949 wooden museum; they are outside this 2026 facade review.
  const later=new Set(['history-sportivnaya-1-1-447','history-sportivnaya-museum-1949']);
  expect(review.buildings.filter(b=>b.modeled).map(b=>b.id).sort()).toEqual(data.buildings.filter(b=>b.address.startsWith('Спортивная улица,')&&!later.has(b.id)).map(b=>b.id).sort());
  expect(Object.keys(models.buildings)).toHaveLength(9);
  expect(review.buildings.find(b=>b.id==='unlocated-history-sportivnaya-1')).toMatchObject({modeled:false,changed:false,status:'unavailable'});
  const views=review.buildings.flatMap(b=>b.views);
  expect(views).toHaveLength(review.statistics.sectors);
  expect(new Set(views.map(v=>v.oid)).size).toBe(review.statistics.cameras);
  for(const row of review.buildings){
   expect(row.exactAllSideCountsVerified).toBe(false);
   for(const v of row.views){expect(new Date(v.captured!*1000).getUTCFullYear()).toBe(v.year);expect(v.url).toContain(v.oid);expect(v.visibility.length).toBeGreaterThan(10);}
  }
 });
 it('keeps new and demolished same-number houses in their existing separate eras',()=>{
  for(const year of [1985,2005,2025] as const)for(const number of [3,5]){
   expect(stageAt(get(number===3?'osm-way-44104681':'osm-way-44104660'),year)).toBe(year===2025?'complete':'absent');
   expect(stageAt(get(`history-sportivnaya-${number}-1-515`),year)).toBe(year===2025?'absent':'complete');
  }
  expect(get('osm-way-520811701').completed.value).toBeNull();
  expect([1985,2005,2025].map(year=>data.buildings.filter(b=>stageAt(b,year as 1985|2005|2025)!=='absent').length)).toEqual([924,2157,2724]); // +Центральная 5 in 1985 and the kindergarten store in 2025 (GitHub issues, 2026-12-30). +2026-12-24 Городская, Калужское шоссе, ТРИНИТИ and «Заречье» up to the garages (2026-12-24, evening). +2026-12-23 and 2026-12-24 мкр В, factory, private streets, highway and institutes; +2026-12-23 Академическая площадь quarter; +2026-12-22 evening: мкр В west of Курочкина and the forest; +2026-12-22 northern extension; // +2026-12-19 five-street review: 10 houses dated to 1985 by photographs, Школьная 1 shell, former Спортивная 1, 6Б only from 2025; +2026-12-16 kindergarten verandas, annexes and halls, pool and Сиреневый 11 structures; +2026-12-18 Октябрьский NE (АТС, Дом быта, ТРИНИТИ, garages; houses 19–31)
 });
 it('preserves licensed panel geometry bindings and independently sourced entrance coordinates',()=>{
  for(const id of ['osm-way-44104661','osm-way-44104674'] as const){
   const b=get(id),previous=oldPanel.buildings[id].lowPanelAsset.value,current=b.lowPanelAsset!.value;
   expect({...current,tint:previous.tint}).toEqual(previous);
   expect(b.entrances!.value).toHaveLength(4);expect(b.floors.value).toBe(5);
   expect(current.tint).not.toBe(previous.tint);
  }
 });
 it('has finite attributed geometry, valid palette keys and unchanged storey counts',()=>{
  for(const id of Object.keys(models.buildings)){
   const b=get(id),model=b.eraModel!.value;
   expect(b.height.value).toBeCloseTo(buildingProfile(b).totalHeight,4);
   for(const year of [1985,2005,2025] as const){
    if(stageAt(b,year)==='absent')continue;
    const geometry=eraGeometry(b,year)!;
    for(const [key,g] of geometry.buffers){
     expect(model.palettes['2025'][key],id+key).toBeDefined();
     expect(g.p.length,id).toBeGreaterThan(0);expect(g.p.every(Number.isFinite),id).toBe(true);
     expect(g.n.every(Number.isFinite),id).toBe(true);expect(g.uv.every(Number.isFinite),id).toBe(true);
     expect(Math.max(...g.i),id).toBeLessThan(g.p.length/3);
    }
    for(const s of geometry.surfaces)expect(s.heights.every(Number.isFinite),id).toBe(true);
   }
  }
 });
 it('keeps blank renovation ends free of invented repeated residential windows',()=>{
  const five=get('osm-way-44104660');
  expect(five.civic).toBeFalsy();expect(get('osm-way-44104681').civic).toBeFalsy();
  expect(five.facadeWindows!.value).toEqual([]);expect(five.appearance!.value.balconyEdges).toEqual([]);
  const end=five.eraModel!.value.parts.filter(p=>p.edge===0&&p.kind==='pane');
  expect(end.length).toBeGreaterThan(0);expect(end.every(p=>p.kind==='pane'&&p.y[1]<3)).toBe(true);
 });
 it('renders the club hip roof above its body and retains an upper collision volume',()=>{
  const b=get('osm-way-137447155'),g=eraGeometry(b,2025)!,base=buildingDatum(b).base,H=buildingProfile(b).bodyHeight;
  expect(Math.max(...g.buffers.get('roof')!.p.filter((_,i)=>i%3===1))).toBeCloseTo(base+H+1.9,5);
  expect(g.colliders.some(c=>Math.abs(c.top-base-H-1.9)<1e-5)).toBe(true);
 });
});

describe('extruded pitched roof',()=>{
 for(const reversed of [false,true])for(const profileReversed of [false,true])it(`lights roof sides and bounds flight collision: footprint${reversed}, profile${profileReversed}`,()=>{
  const footprint:Point[]=[[0,0],[6,0],[6,10],[0,10]];if(reversed)footprint.reverse();
  const outline:[number,number][]=[[0,3],[3,4],[6,3]];if(profileReversed)outline.reverse();
  const b:Building={...get('osm-way-520811701'),footprint,eraModel:{value:{basis:'roof-test',palettes:{'2025':{roof:{finish:'metal',color:'#777777'}}},parts:[{kind:'profile-wall',edge:0,outline,d:[-10,0],mat:'roof',solid:true}]},confidence:'inferred',evidence:[]}};
  const geometry=eraGeometry(b,2025)!,g=geometry.buffers.get('roof')!,base=buildingDatum(b).base;let slopes=0;
  for(let i=0;i<g.i.length;i+=3){
   const ids=g.i.slice(i,i+3),ny=g.n[ids[0]*3+1];
   if(Math.abs(ny)<.1||ids.every(j=>g.p[j*3+1]<=base+3.00001))continue;
   expect(ny).toBeGreaterThan(.1);slopes++;
  }
  expect(slopes).toBe(4);expect(geometry.colliders.at(-1)!.bottom).toBeCloseTo(base+3,4);expect(geometry.colliders.at(-1)!.top).toBeCloseTo(base+4,4);
 });
});
