import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import {junction} from '../data/overrides/district-review.json';
import type {WorldData,Year,Road} from '../src/world/types';
import {roadsAt,parkingAt,landAt} from '../src/timeline/environment';
import {snapshot,stageAt} from '../src/timeline/snapshot';
import {streetGround} from '../src/environment/street-ground';
import {resolveSurfaces} from '../src/environment/surface-layout';
import {stripHeight} from '../src/environment/surfaces';
import {terrainHeight} from '../src/world/math';

const data=raw as unknown as WorldData;
const road=(year:Year,id:number)=>roadsAt(data,year).find(r=>r.id==='osm-way-'+id);
describe('southern junction and hospital district',()=>{
 it('keeps the direct turn before July 2017, with separate incoming and outgoing lanes in 2005',()=>{
  for(const year of [1985,2005] as const){
   for(const id of junction.arms)expect(road(year,id)!.points.at(-1)).toEqual(junction.center);
   const inbound=road(year,junction.east)!;
   expect(inbound.points[0]).toEqual(junction.center);
   expect(inbound.points.at(-1)).toEqual(road(year,junction.eastRoute)!.points[0]);
   expect(inbound.periods?.find(p=>p.year===year)?.evidence).toContain('d16-2017');
  }
  for(const id of junction.modernOnly){
   expect(road(1985,id)).toBeUndefined();expect(road(2005,id)).toBeUndefined();
   expect(road(2025,id)?.trafficIsland).toBe(true);
  }
  const exit=(year:Year)=>roadsAt(data,year).find(r=>r.id===junction.oldShortcut);
  expect(exit(1985)).toBeUndefined();expect(exit(2025)).toBeUndefined();
  expect(road(2005,junction.arms[2])!.points).toContainEqual(exit(2005)!.points[0]);
  expect(road(2005,junction.east)!.points).toContainEqual(exit(2005)!.points.at(-1));
 });
 it('keeps industrial, retail and residential changes separate',()=>{
  for(const year of [1985,2005,2025] as const){
   const b=snapshot(data,year),has=(id:number)=>b.some(v=>v.osmId===id);
   expect(has(503207700)).toBe(year===2025);
   expect(landAt(data,year).some(l=>l.id==='d16-grove')).toBe(year!==2025);
   expect(parkingAt(data,year).some(p=>p.id==='d16-shop-parking')).toBe(year===2025);
   expect(b.filter(v=>v.id.startsWith('reference-metal-'))).toHaveLength(year===2025?0:6);
   // Before the street a track ran between the garage rows, a few metres off its axis (aerials of 1984 and 2004–2007).
   expect(road(year,139066859)?.surface).toBe(year===2025?'asphalt':undefined);
   const track=roadsAt(data,year).filter(r=>/^quarter-solnechny-[ab]-?(85|05)$/.test(r.id));
   expect(track.length>0).toBe(year!==2025);
   for(const r of track)expect(r.crossSection?.kerbSides??[]).toEqual([]);
   expect(b.some(v=>v.id==='reference-gai')).toBe(year===2005);
   const hospital=b.find(v=>v.osmId===47450739)!;
   expect(hospital.constructionFrame?.value.cranes).toHaveLength(2);
   expect(stageAt(hospital,year)).toBe(year===1985?'construction':'complete');
  }
 });
});

describe('pavement junctions',()=>{
 const drive:Road={id:'drive',kind:'service',width:4,name:'',points:[[-15,0],[15,0]],crossSection:{kerbSides:['left','right']}};
 it('meets the asphalt on both sides of a slanted crossing and opens its kerbs',()=>{
  const walk:Road={...drive,id:'walk',width:2,kind:'footway',points:[[-5,-10],[5,10]],crossSection:{...drive.crossSection,lift:.15}};
  const {layers}=resolveSurfaces(streetGround([drive,walk]).layers);
  for(const k of [-1,1]){
   const h=(z:number)=>layers.flatMap(l=>l.quads.map(q=>stripHeight(q,z/2,z))).filter((v):v is number=>v!==null);
   expect(h(k*2.001)[0]).toBeCloseTo(terrainHeight(k*1.0005,k*2.001)+.035,2);
   expect(h(k*4)[0]).toBeCloseTo(terrainHeight(k*2,k*4)+.15,2);
  }
 });
 it('fills an outside corner both within a way and between ways',()=>{
  for(const ways of [[{...drive,points:[[-9,0],[0,0],[0,9]]}],[{...drive,points:[[-9,0],[0,0]]},{...drive,id:'turn',points:[[0,0],[0,9]]}]] as Road[][]){
   const {layers}=resolveSurfaces(streetGround(ways).layers);
   for(let i=1;i<12;i++){
    const t=i*Math.PI/24;
    expect(layers.some(l=>l.material==='asphalt'&&l.quads.some(q=>stripHeight(q,1.9*Math.sin(t),-1.9*Math.cos(t))!==null))).toBe(true);
   }
  }
 });
});
