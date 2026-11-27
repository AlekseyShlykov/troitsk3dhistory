import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {crossSection,stripQuads,stripHeight,isPedestrian,isUnpaved} from '../src/environment/surfaces';
import {surfaceMesh,vegetation,roadDistance} from '../src/environment/generator';
import {CollisionWorld} from '../src/player/collision';
import {installElevation} from '../src/world/elevation';
import {terrainHeight} from '../src/world/math';
import {roadsAt} from '../src/timeline/environment';
import {snapshot} from '../src/timeline/snapshot';
import type {Batches} from '../src/environment/batch';
import type {WorldData,Road,Year} from '../src/world/types';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
const data=raw as unknown as WorldData;
installElevation(dem);

describe('observed roads, sidewalks and raised edges',()=>{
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
 it('makes raised edges period-specific and supplies every observed entrance approach',()=>{
  for(const year of [1985,2005] as const)expect(roadsAt(data,year).some(r=>crossSection(r).kerbSides?.length)).toBe(false);
  const modern=roadsAt(data,2025);expect(modern.filter(r=>r.id.startsWith('observed-entry-')).length).toBe(15);
  const h14=data.buildings.find(b=>b.id==='osm-way-44104608')!;expect(h14.entrances!.value.every(e=>e.normal[0]<-.9)).toBe(true);
  expect(modern.some(r=>isPedestrian(r)&&crossSection(r).lift>=.14)).toBe(true);
  expect(isUnpaved({...modern[0],kind:'footway',surface:'dirt'})).toBe(true);
  for(const p of data.environment!.objects){expect(p.from).toBe(2025);expect(p.to).toBe(2025);expect(p.evidence!.length).toBeGreaterThan(0);}
 });
});

describe('dense, dated forests with open path corridors',()=>{
 it('has a substantial forest population without trunks in road/footpath corridors',()=>{
  const fake={add:()=>{}} as unknown as Batches,counts:Record<number,number>={};
  for(const year of [1985,2005,2025] as Year[]) {
   const trees=vegetation(data,snapshot(data,year),year,.6,fake,{},new CollisionWorld()).filter(t=>t.id.startsWith('tree-'));
   counts[year]=trees.length;
   expect(trees.length).toBeGreaterThan(500);
   for(const t of trees)expect(roadDistance(t.position,roadsAt(data,year))).toBeGreaterThanOrEqual(2.4);
  }
  console.log('Forest trees at default vegetation:',counts);
 });
});
