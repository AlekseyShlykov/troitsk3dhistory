import {describe,it,expect} from 'vitest';
import {Flight,flightConfig} from '../src/player/flight';
import {CollisionWorld} from '../src/player/collision';
const setup=()=>{const c=new CollisionWorld();c.bounds=[-2000,-2000,2000,2000];return {c,f:new Flight(c,()=>0),p:{x:0,y:0,z:0}};};
const hover={x:0,z:0,running:false},forward={x:0,z:1,running:false};
const steps=(f:Flight,p:{x:number;y:number;z:number},seconds:number,m=hover,pitch=0)=>{for(let i=0;i<Math.round(seconds*60);i++)f.update(1/60,p,m,0,pitch);};
describe('Superman flight',()=>{
 it('jumps upright before blending into flight and hovers without continuous input',()=>{
  const {f,p}=setup();f.start(0);steps(f,p,.1);expect(p.y).toBe(0);expect(f.blend).toBe(0);
  steps(f,p,.3);expect(p.y).toBeGreaterThan(.1);expect(f.blend).toBeLessThan(1);
  steps(f,p,1);expect(f.mode).toBe('flying');expect(f.blend).toBe(1);
  steps(f,p,2);const y=p.y;steps(f,p,2);expect(Math.abs(y-p.y)).toBeLessThan(.001);
 });
 it('uses the mouse pitch in three dimensions, normalizes diagonals and boosts on Shift',()=>{
  const {f,p}=setup();f.start(0);steps(f,p,1);const y=p.y;steps(f,p,3,forward,-Math.PI/6);
  expect(p.y).toBeGreaterThan(y+20);expect(f.speed).toBeCloseTo(flightConfig.speed,3);
  steps(f,p,2,{...forward,x:1},0);expect(f.speed).toBeCloseTo(flightConfig.speed,3);
  steps(f,p,2,{...forward,running:true},0);expect(f.speed).toBeCloseTo(flightConfig.boost,3);
 });
 it('sweeps walls and roofs without tunneling, while allowing flight over a house',()=>{
  const {c}=setup();c.colliders=[{id:'house',polygon:[[0,0],[10,0],[10,10],[0,10]],bottom:0,top:30}];
  expect(c.moveAir([-4,10,5],[20,0,0])[0]).toBeLessThan(0);
  expect(c.moveAir([-4,40,5],[20,0,0])[0]).toBeCloseTo(16);
  expect(c.moveAir([5,40,5],[0,-50,0])[1]).toBeGreaterThanOrEqual(30);
 });
 it('lands on clear ground, pauses flight with a modal and respects the map boundary',()=>{
  const {f,p,c}=setup();f.start(0);steps(f,p,1);const before={...p};f.update(1,p,forward,0,-1,false);expect(p).toEqual(before);
  steps(f,p,2,forward,-.3);f.land([p.x,p.z]);steps(f,p,8);expect(f.mode).toBe('ground');expect(p.y).toBe(0);
  expect(c.moveAir([1998,50,0],[20,0,0])[0]).toBeLessThan(2000);
 });
});
