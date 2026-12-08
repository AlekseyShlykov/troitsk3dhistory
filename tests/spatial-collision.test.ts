import {describe,it,expect} from 'vitest';
import {CollisionWorld} from '../src/player/collision';
import {inPolygon,nearestOnSegment,seeded} from '../src/world/math';
import type {Point} from '../src/world/types';
describe('local collision broad phase',()=>{
 it('matches exact full-list collision results while rejecting distant objects',()=>{
  const c=new CollisionWorld();c.bounds=[-5000,-5000,5000,5000];
  for(let x=-50;x<50;x++)for(let z=-50;z<50;z++)c.colliders.push({id:x+':'+z,polygon:[[x*20,z*20],[x*20+2,z*20],[x*20+2,z*20+2],[x*20,z*20+2]],bottom:0,top:10});
  const random=seeded(71);
  for(let i=0;i<60;i++){
   const p:Point=[random()*1500-750,random()*1500-750],radius=.5;
   const free=!c.colliders.some(o=>inPolygon(p,o.polygon)||o.polygon.some((a,i)=>{const q=nearestOnSegment(p,a,o.polygon[(i+1)%4]);return Math.hypot(p[0]-q[0],p[1]-q[1])<radius;}));
   expect(c.isFree(p,radius)).toBe(free);
  }
  expect(c.metrics.candidates/c.metrics.queries).toBeLessThan(10);
 },15000);
 it('tracks appended, replaced and truncated colliders and applies altitude only when requested',()=>{
  const c=new CollisionWorld(),house={id:'house',polygon:[[0,0],[10,0],[10,10],[0,10]] as Point[],bottom:0,top:30};
  expect(c.isFree([5,5])).toBe(true);c.colliders.push(house);expect(c.isFree([5,5])).toBe(false);expect(c.isFree([5,5],.32,31,33)).toBe(true);
  expect(c.cameraDistance([-3,1,5],[5,1,5])).toBeCloseTo(2.75);
  c.colliders.length=0;expect(c.isFree([5,5])).toBe(true);c.colliders=[house];expect(c.isFree([5,5])).toBe(false);
 });
});
