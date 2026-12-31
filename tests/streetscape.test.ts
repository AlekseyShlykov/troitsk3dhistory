import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {crossSection,stripQuads,stripHeight,isPedestrian,isUnpaved} from '../src/environment/surfaces';
import {surfaceMesh,vegetation,roadDistance} from '../src/environment/generator';
import {inLand,inPolygon} from '../src/world/math';
import {CollisionWorld} from '../src/player/collision';
import {installElevation} from '../src/world/elevation';
import {terrainHeight} from '../src/world/math';
import {roadsAt,landAt} from '../src/timeline/environment';
import {snapshot} from '../src/timeline/snapshot';
import type {Batches} from '../src/environment/batch';
import type {WorldData,Road,Year} from '../src/world/types';
import raw from '../public/data/world.json';
import {boxIndex,roadsNear} from './helpers/near';
import dem from '../public/data/elevation.json';
import {busShelter,stopPlatform,stopPoint,stopsAt} from '../src/environment/stops';
import {entranceDesign,entryRise} from '../src/buildings/entrance';
const data=raw as unknown as WorldData;
installElevation(dem);

describe('observed roads, sidewalks and raised edges',()=>{
 it('keeps shelter fronts open, backs solid and platforms grounded in the observed era',()=>{
  expect(stopsAt(data,1985).map(s=>s.shelter)).toEqual([...Array(4).fill('pole'),...Array(6).fill('metal'),'pole',...Array(3).fill('metal')]); // + two shelters by Ватутинки, form assumed (2026-12-24); + the village stop on the highway, assumed (2026-12-24); + six shelters on Калужское шоссе (photograph of 1981) and the pole at the factory (2026-12-23)
  expect(stopsAt(data,2005).map(s=>s.shelter)).toEqual([...Array(11).fill('metal'),'pole','pole',...Array(6).fill('metal'),...Array(3).fill('pole'),...Array(5).fill('metal')]); // + three by Ватутинки (2026-12-24); + the highway, the factory and the institutes (panoramas of 2010 and 2012, 2026-12-24); +2 микрорайон В, form assumed (2026-12-23); +2 Октябрьский (PastVu 2000); +4 Октябрьский NE (PastVu 1998–2000, 2026-12-18)
  expect(stopsAt(data,2025)).toHaveLength(51); // +6 by Ватутинки (2026-12-24); +23 along the highway, at the factory and the institutes (2026-12-24); +5 Академическая площадь, Курочкина and Летохова (2026-12-23); +4 Октябрьский NE (2026-12-18)
  for(const stop of stopsAt(data,2025)){
   const collision=new CollisionWorld(),fake={add:()=>{}} as unknown as Batches;
   collision.bounds=data.meta.bounds;// the default ±500 m box excludes the northern stops
   busShelter(stop,fake,{},collision);
   const front=stopPoint(stop,0,.25),back=stopPoint(stop,0,-stop.depth/2),platform=stopPlatform(stop);
   expect(collision.isFree(front)).toBe(true);
   expect(collision.isFree(back)).toBe(stop.shelter==='pole');// a pole stop has no back wall (Академическая площадь, 2026-12-23)
   expect(platform.some(q=>stripHeight(q,...front)!>terrainHeight(...front)+.12)).toBe(true);
   expect(data.evidence.some(e=>e.id===stop.evidence[0])).toBe(true);
  }
 });
 it('distinguishes the straight ramp at Sol2 from steps and retains all six Central30 courtyard entrances',()=>{
  const b=data.buildings.find(b=>b.id==='osm-way-44104625')!,ramp=entranceDesign(b,b.entrances!.value.find(e=>e.label==='1'));
  const run=ramp.straightRamp!.length,start=ramp.landingDepth;
  expect(entryRise(ramp,0,start)).toBeCloseTo(ramp.landingHeight);
  expect(entryRise(ramp,0,start+run/2)).toBeCloseTo(ramp.landingHeight/2);
  expect(entryRise(ramp,0,start+run)).toBe(0);expect(entryRise(ramp,0,start+run+.01)).toBeNull();
  const central=data.buildings.find(b=>b.id==='osm-way-44104616')!;expect(central.entrances!.value).toHaveLength(6);
  expect(roadsAt(data,2025).filter(r=>r.id.startsWith('south-entry-')).length).toBe(12);
  const earlier=roadsAt(data,2005).find(r=>r.id==='osm-way-41817335')!;
  expect(earlier.width).toBeLessThan(roadsAt(data,2025).find(r=>r.id===earlier.id)!.width);
  expect(earlier.periods!.find(p=>p.year===2005)!.evidence).toContain('owner-historical-access-2026');
 });
 it('retains the school multipolygon, low shops and evidence-limited end walls',()=>{
  const school=data.buildings.find(b=>b.id==='osm-relation-2611805')!;
  expect(school.address).toBe('Октябрьский проспект, 6');expect(school.footprint.length).toBeGreaterThan(30);expect(school.floors.value).toBe(3);
  // Owner statement 2026-12-08: the Oktyabrsky 6 gymnasium is shown in every era.
  for(const y of [1985,2005,2025] as const)expect(snapshot(data,y).some(b=>b.id===school.id)).toBe(true);
  for(const id of ['osm-way-137804988','osm-way-1223026889'])expect(data.buildings.find(b=>b.id===id)!.floors.value).toBe(1);
  for(const id of ['osm-way-44104622','osm-way-44104623']){
   const end=data.buildings.find(b=>b.id===id)!.wallFinishes!.value.find(f=>f.edges.includes(3))!;
   expect(end.finish).toBe('aggregate');expect(end.windowColumns).toEqual([.5]);expect(end.from).toBe(2025);
  }
  const back=roadsAt(data,2025).find(r=>r.id==='observed-14-back-walk')!;
  expect(back.points[0]).toEqual([-12.475,208.535]);expect(back.points.at(-1)).toEqual([6.481,142.545]);
  // Owner statement 2026-12-07: the 2025 rear walk is shown in 2005 (inferred), never in 1985.
  expect(roadsAt(data,2005).find(r=>r.id===back.id)?.periods?.find(p=>p.year===2005)?.evidence).toContain('owner-2005-paths-2026');
  // 1985 only through the owner's 2026-12-08 'paths unchanged since 1985' rule.
  expect(roadsAt(data,1985).find(r=>r.id===back.id)?.periods?.find(p=>p.year===1985)?.evidence).toContain('owner-1985-paths-2026');
 });
 it('keeps the road below its kerb and the raised sidewalk',()=>{
  const road:Road={id:'probe',name:'',kind:'service',width:4,points:[[0,0],[0,10]],crossSection:{kerbSides:['left'],kerbLift:.17}};
  const spec=crossSection(road),roadQ=stripQuads(road.points,4,spec.lift),kerbQ=stripQuads(road.points,.18,spec.kerbLift,2.09),walkQ=stripQuads([[ -3,0],[-3,10]],1.6,.15);
  const at=(qs:ReturnType<typeof stripQuads>,x:number,z:number)=>Math.max(...qs.map(q=>stripHeight(q,x,z)??-Infinity))-terrainHeight(x,z);
  expect(at(roadQ,0,5)).toBeCloseTo(.035,3);expect(at(kerbQ,-2.09,5)).toBeCloseTo(.17,3);expect(at(walkQ,-3,5)).toBeCloseTo(.15,3);
  expect(roadQ.every(q=>stripHeight(q,5,5)===null)).toBe(true);
 });
 it('grounds the player on the exact rendered slope triangles, including a corner',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),qs=stripQuads([[10,-60],[15,-50],[15,-40]],1.8,.15),mesh=surfaceMesh(scene,'probe',qs,new StandardMaterial('probe',scene),true);
  const pos=mesh.getVerticesData('position')!,norm=mesh.getVerticesData('normal')!;
  expect(norm[1]).toBeGreaterThan(0);
  for(const q of qs) {
   const x=q.points[0][0]*.2+q.points[2][0]*.3+q.points[1][0]*.5,z=q.points[0][1]*.2+q.points[2][1]*.3+q.points[1][1]*.5;
   expect(stripHeight(q,x,z)).toBeCloseTo(q.heights[0]*.2+q.heights[2]*.3+q.heights[1]*.5,6);
  }
  expect(pos.length).toBeGreaterThan(qs.length*12);scene.dispose();engine.dispose();
 });
 it('shares requested raised edges across eras and supplies every observed entrance approach',()=>{
  for(const year of [1985,2005] as const)expect(roadsAt(data,year).some(r=>crossSection(r).kerbSides?.length)).toBe(true);
  const modern=roadsAt(data,2025);expect(modern.filter(r=>r.id.startsWith('observed-entry-')).length).toBe(15);
  const h14=data.buildings.find(b=>b.id==='osm-way-44104608')!;expect(h14.entrances!.value.every(e=>e.normal[0]<-.9)).toBe(true);
  expect(modern.some(r=>isPedestrian(r)&&crossSection(r).lift>=.14)).toBe(true);
  expect(isUnpaved({...modern[0],kind:'footway',surface:'dirt'})).toBe(true);
  // Only the 1985 grove benches of School 1 are dated earlier, by 1985 photographs.
  for(const p of data.environment!.objects){if(p.id.startsWith('district22-')){
    expect(p.confidence).toBe('inferred');
    expect(p.evidence?.some(id=>id.startsWith('district22-'))).toBe(true);
    expect(p.from).toBe(p.id.startsWith('district22-kvant-')?2025:2005);
    expect(p.to).toBe(p.id.startsWith('district22-games-')?2005:2025);
   }else if(p.id.startsWith('review21-')){expect(p.evidence!.some(e=>e.startsWith('dec21-')),p.id).toBe(true);expect(p.from).toBeLessThanOrEqual(p.to!);}else if(p.id.startsWith('c17-')){expect(p.evidence!.some(e=>e.startsWith('c17-'))).toBe(true);expect(p.from).toBeLessThanOrEqual(p.to!);}else if(p.id.startsWith('d16-play-')){expect(p.evidence).toContain('d16-s6');expect(p.from).toBe(['d16-play-2','d16-play-4'].includes(p.id)?2005:2025);}else if(p.id.startsWith('school1-grove-bench-'))expect([p.from,p.to,p.evidence]).toEqual([1985,1985,['pastvu-school1-1965-2000']]);else if(p.id.startsWith('polyclinic5-')){expect(p.evidence!.some(e=>/^(pastvu-polyclinic5|polyclinic5-panoramas)/.test(e))).toBe(true);if((p.from??2025)<2025)expect(p.evidence).toContain('pastvu-polyclinic5-1974-2000');expect(p.from).toBeLessThanOrEqual(p.to!);}else if(/^(kg\d|pool17|s11[ab])-/.test(p.id)){/* Kindergarten, pool and Сиреневый 11 grounds (2026-12-16): photo- or panorama-dated. */expect(p.evidence!.some(e=>/^(pastvu-(kg\d|pool17|sirenevy11a)|(kg\d|pool17|sirenevy11)-panoramas)/.test(e)),p.id).toBe(true);expect(p.from).toBeLessThanOrEqual(p.to!);}else if(p.id.startsWith('st-')){/* Five-street review (2026-12-19): photo- or panorama-dated playgrounds. */expect(p.evidence!.some(e=>/^(sp|pk|sh|ls|pi)-/.test(e)),p.id).toBe(true);expect(p.from).toBeLessThanOrEqual(p.to!);}else if(p.id.startsWith('kz-')){expect(p.evidence!.some(e=>/^(kw|kn|tx|dr|fz)-/.test(e)),p.id).toBe(true);expect(p.from).toBeLessThanOrEqual(p.to!);}else if(p.id.startsWith('quarter-')){/* Академическая площадь quarter (2026-12-23). */expect(p.evidence!.some(e=>/^(aq|mv|in|gd|kw|kn|tx|dr|fz)-/.test(e)),p.id).toBe(true);expect(p.from).toBeLessThanOrEqual(p.to!);}else{expect(p.from).toBe(2025);expect(p.to).toBe(2025);}expect(p.evidence!.length).toBeGreaterThan(0);}
 });
});

describe('dense, dated forests with open path corridors',()=>{
 it('has a substantial forest population without trunks in road/footpath corridors',()=>{
  const fake={add:()=>{}} as unknown as Batches,counts:Record<number,number>={};
  for(const year of [1985,2005,2025] as Year[]) {
   const trees=vegetation(data,snapshot(data,year),year,.6,fake,{},new CollisionWorld());
   counts[year]=trees.length;
   const previous={1985:2896,2005:2484,2025:4608};
   expect(trees.length).toBeGreaterThan(previous[year]*1.6);
   // Keep the independent exact distance oracle. A conservative road AABB
   // proves distant roads cannot violate2.4m clearance, avoiding millions of
   // unnecessary segment projections in this correctness test (not a benchmark).
   const near=roadsNear(roadsAt(data,year),2.4),crowded=trees.filter(t=>roadDistance(t.position,near(t.position))<(t.id.startsWith('tree-')?2.4:.65));
   expect(crowded.map(t=>t.id)).toEqual([]);
   const woods=landAt(data,year).filter(l=>['forest','wood'].includes(l.kind)),houses=boxIndex(snapshot(data,year),b=>[...b.footprint,...(b.entrances?.value.map(e=>e.position)??[])],()=>4),woodAt=boxIndex(woods,l=>l.points);
   const wild=trees.filter(t=>t.id.startsWith('tree-'));
   expect(wild.filter(t=>!woodAt(t.position).some(l=>inLand(t.position,l))).map(t=>t.id)).toEqual([]);
   expect(wild.filter(t=>houses(t.position).some(b=>inPolygon(t.position,b.footprint)||b.entrances?.value.some(e=>Math.hypot(t.position[0]-e.position[0],t.position[1]-e.position[1])<4))).map(t=>t.id)).toEqual([]);
  }
  // Includes surviving photo-based boulevard trees after route clearance.
  expect(counts).toEqual({1985:95344,2005:91379,2025:83209}); // The wood of ИЗМИРАН at Юбилейная 7 (owner 2026-12-31). The row between the White House and its kindergarten (GitHub issue 1, 2026-12-30). The woods of ТРИНИТИ, ФИАН and ИЯИ in the earlier years (owner 2026-12-25). Городская, the garages, ТРИНИТИ and Заречье (2026-12-24). The institutes, the forest to «Лесная», the highway and the river bank (2026-12-24). Лес по сторонам улицы Летохова и двора насосной станции (2026-12-23). Лес между мкр В и старой картой (22 декабря, вечер): около 3,9 тыс. деревьев в каждой эпохе. Северное расширение до Десны (2026-12-22): леса клина, берега и поймы. Расширение леса за Октябрьским 22 декабря. Учтены проходы, площадки и посадки 21 декабря. Добавлены посадки пяти улиц по фото (2026-12-19). Посадки 1985 года после проверки габаритов и прореживания леса; +лес северо-восточного участка Октябрьского (2026-12-18).
  console.log('Forest trees at default vegetation:',counts);
 },60000); // larger map (2026-12-09)
 it('keeps tree positions deterministic when the vegetation setting is lowered',()=>{
  const fake={add:()=>{}} as unknown as Batches;
  const population=(density:number)=>vegetation(data,snapshot(data,2005),2005,density,fake,{},new CollisionWorld());
  const dense=new Map(population(.6).map(t=>[t.id,t]));
  for(const t of population(.3))expect(t).toEqual(dense.get(t.id));
 },60000); // larger map (2026-12-24)
});
