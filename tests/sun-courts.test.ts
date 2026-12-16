import {describe,expect,it} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import {installElevation,sampleElevation} from '../src/world/elevation';
import type {WorldData,Point} from '../src/world/types';
import {roadsAt} from '../src/timeline/environment';
import {parkingAt,parkingSlots} from '../src/environment/parking';
import {inPolygon,nearestOnSegment} from '../src/world/math';
import {stripQuads} from '../src/environment/surfaces';
import {vehiclePolygon} from '../src/environment/vehicles';

const data=raw as unknown as WorldData;
const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
installElevation(dem);
describe('Солнечная, 2, 4, 6, 8, 14',()=>{
 it('привязывает 17 подходов к входам и доводит их до проезда во всех трёх эпохах',()=>{
  for(const year of [1985,2005,2025] as const){
   const roads=roadsAt(data,year);
   let count=0;
   for(const number of [2,4,6,8,14]){
    const b=data.buildings.find(b=>b.address==='Солнечная улица, '+number)!;
    const drive=roads.find(r=>r.id===(number===14?'osm-way-1431986892':year===2025?'osm-way-41817332':'historical-courtyard-2-8'))!;
    for(const [i,e] of b.entrances!.value.entries()){
     const id=number<=4?'south-entry-'+b.osmId+'-'+i:'observed-entry-'+b.osmId+'-'+(i+1);
     const r=roads.find(r=>r.id===id)!;
     const [a,foot,end]=r.points;
     expect(a,id).toEqual(e.position);
     expect(r.points).toHaveLength(3);
     const design=e.design??b.entranceDesign!.value;
     expect(dist(a,foot),id).toBeCloseTo(design.landingDepth+(design.straightRamp?.length??design.steps*design.tread),2);
     const gap=Math.min(...drive.points.slice(1).map((q,j)=>dist(end,nearestOnSegment(end,drive.points[j],q))));
     expect(gap,id+' '+year).toBeLessThan(drive.width/2);
     expect(r.crossSection?.endLift).toBe(.035);
     expect(r.crossSection?.flare).toBeGreaterThan(0);
     const len=dist(a,end);
     const heights=Array.from({length:51},(_,j)=>sampleElevation(dem,a[0]+(end[0]-a[0])*j/50,a[1]+(end[1]-a[1])*j/50));
     expect(Math.max(...heights.slice(1).map((v,j)=>Math.abs(v-heights[j])*50/len)),id).toBeLessThan(.06);
     count++;
    }
   }
   expect(count).toBe(17);
  }
 });
 it('сохраняет толщину бордюра на расширении с обеих сторон подхода',()=>{
  const points:Point[]=[[4,7],[12,13]],terminal={endLift:.035,length:4.8,flare:1.3};
  const walk=stripQuads(points,5,.14,0,terminal);
  for(const side of [-1,1]){
   const kerb=stripQuads(points,.12,.16,side*2.56,terminal);
   for(const [i,q] of kerb.entries()){
    expect(dist(q.points[2],q.points[3])).toBeCloseTo(.12);
    expect(dist(q.points[side>0?2:3],walk[i].points[side>0?3:2])).toBeLessThan(1e-6);
   }
  }
  expect(dist(walk.at(-1)!.points[2],walk.at(-1)!.points[3])).toBeCloseTo(7.6);
 });
 it('оставляет деревья вне стоянок и ставит машины вдоль палисадника № 14',()=>{
  for(const year of [1985,2005] as const)expect(parkingAt(data,year).filter(p=>p.id.startsWith('yards-'))).toHaveLength(0);
  const bays=parkingAt(data,2025).filter(p=>p.id.startsWith('yards-'));
  expect(bays).toHaveLength(13);
  for(const p of bays){
   for(const tree of data.environment!.trees)if(tree.to===2025)expect(inPolygon(tree.position,p.points),p.id+' '+tree.id).toBe(false);
   for(const slot of parkingSlots(p)){
    if(p.id.startsWith('yards-14-'))expect(Math.abs(Math.cos(slot.yaw))).toBeGreaterThan(.95);
    for(const corner of vehiclePolygon(slot.position,slot.yaw,1.94,4.9))expect(inPolygon(corner,p.points),slot.id).toBe(true);
   }
  }
 });
});
