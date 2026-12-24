import {describe,it,expect} from 'vitest';
import {designed} from './helpers/connectors';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import raw from '../public/data/world.json';
import source from '../data/raw/clinic-construction-2026-11-29.json';
import {frameAt,frameColumns,slabGeometry,constructionFrame} from '../src/buildings/construction';
import {buildingProfile} from '../src/buildings/profile';
import {stageAt,snapshot} from '../src/timeline/snapshot';
import {roadsAt} from '../src/timeline/environment';
import {Batches} from '../src/environment/batch';
import {geoToLocal,inPolygon} from '../src/world/math';
import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData,b=data.buildings.find(b=>b.id==='reference-clinic-october5a-construction')!;
describe('dated full-height construction',()=>{
 it('keeps the2025 frame separate from completed2026 operation and later OSM mapping',()=>{
  expect(stageAt(b,2025)).toBe('construction');expect(b.completed.value).toBe(2026);
  expect(b.floors.value).toBe(4);expect(b.height.confidence).toBe('inferred');
  for(const year of [1985,2005] as const){expect(snapshot(data,year).some(x=>x.id===b.id)).toBe(false);expect(frameAt(b,year)).toBeUndefined();}
  expect(source.sourceGeometry.mappingTimestamp.startsWith('2026')).toBe(true);
  expect(b.footprint).toHaveLength(source.sourceGeometry.coordinates.length-1);
  for(const [i,p] of b.footprint.entries()){
   const [lon,lat]=source.sourceGeometry.coordinates[i],q=geoToLocal(lon,lat,data.meta.origin);
   expect(p[0]).toBeCloseTo(q[0],2);expect(p[1]).toBeCloseTo(q[1],2);
  }
 });
 it('triangulates concave slabs without filling the two open courtyard notches',()=>{
  for(const points of [b.footprint,[...b.footprint].reverse()]){
   const g=slabGeometry(points,10,.3);let topArea=0;
   for(let i=0;i<g.indices.length;i+=3){
    const vertices=g.indices.slice(i,i+3).map(n=>g.positions.slice(n*3,n*3+3));
    if(vertices.every(p=>p[1]===10)){
     const [a,c,d]=vertices,normal=(c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]);
     expect(normal).toBeGreaterThan(0);topArea+=normal/2;
     expect(inPolygon([vertices.reduce((s,p)=>s+p[0]/3,0),vertices.reduce((s,p)=>s+p[2]/3,0)],points)).toBe(true);
    }
   }
   const area=Math.abs(points.reduce((s,a,i)=>s+a[0]*points[(i+1)%points.length][1]-points[(i+1)%points.length][0]*a[1],0))/2;
   expect(topArea).toBeCloseTo(area,4);
  }
 });
 it('renders full four-level slabs and deterministic supports without finished walls/windows',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:import('@babylonjs/core/Meshes/mesh').Mesh[]=[];
  try{
   const batches=new Batches(scene,meshes),f=frameAt(b,2025)!,profile=buildingProfile(b),m=new StandardMaterial('concrete',scene);
   expect(frameColumns(b.footprint,f.baySpacing,f.columnWidth)).toEqual(frameColumns(b.footprint,f.baySpacing,f.columnWidth));
   const result=constructionFrame(scene,b,2025,batches,m);batches.finish();
   const ys=result.meshes[0].getVerticesData('position')!.filter((_,i)=>i%3===1);
   expect(Math.max(...ys)-result.base).toBeCloseTo(profile.bodyHeight,4);
   expect(profile.bodyHeight).toBeCloseTo(17.5,5);
   expect(result.meshes).toHaveLength(1);expect(meshes.every(m=>m.name.startsWith('construction-columns'))).toBe(true);
   expect(meshes.reduce((n,m)=>n+m.thinInstanceCount,0)).toBe(frameColumns(b.footprint,f.baySpacing,f.columnWidth).length);
   expect(new Set(ys.map(y=>Math.round((y-result.base)*1000))).size).toBe(10); // five slabs, upper/lower faces
  }finally{scene.dispose();engine.dispose();}
 });
 it('withholds the mapped continuation under the frame while retaining the outside path',()=>{
  const road=roadsAt(data,2025).find(r=>r.id==='osm-way-1023933109')!;
  expect(designed(road,2025)).toEqual([[55.416,780.984],[91.019,769.897]]);
  for(const p of road.points)expect(inPolygon(p as Point,b.footprint)).toBe(false);
  // The full mapped run survives in the source record now that the area holds it.
  expect(data.roads.find(r=>r.id===road.id)!.points).toHaveLength(6);
 });
});
