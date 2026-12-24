import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import {buildingProfile} from '../src/buildings/profile';
import {civicWings,civicVolumeColliders} from '../src/buildings/civic-profile';
import {CollisionWorld} from '../src/player/collision';
import {stageAt} from '../src/timeline/snapshot';
import {entranceColliders} from '../src/buildings/entrance';
import {installElevation} from '../src/world/elevation';
import {hippedRoofGeometry} from '../src/buildings/civic-roof';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import type {WorldData} from '../src/world/types';

const data=raw as unknown as WorldData,get=(id:number)=>data.buildings.find(b=>b.osmId===id)!;
installElevation(dem);
describe('attributed service-building volumes',()=>{
 it('keeps the2018 ambulance substation out of both older snapshots',()=>{
  const b=get(1066977044);
  expect(b.floors.value).toBe(3);expect(b.floors.confidence).toBe('verified');
  expect(b.completed.value).toBe(2018);
  for(const y of [1985,2005] as const)expect(stageAt(b,y)).toBe('absent');
  expect(stageAt(b,2025)).toBe('complete');
  expect(buildingProfile(b).bodyHeight).toBeCloseTo(11.6,5);
  expect(b.height.confidence).toBe('inferred');
 });
 it('blocks the camera at the high wing while keeping the air above the low garage free',()=>{
  const b=get(1066977044),lower=b.civic!.value.lowerHeight!,c=new CollisionWorld();
  c.colliders=civicVolumeColliders(b,0,-1,lower,2025)!;
  const cross=(z:number,y:number)=>c.cameraDistance([-245,y,z],[-180,y,z]);
  expect(cross(440,8)).toBeCloseTo(65,4);
  expect(cross(400,8)).toBeLessThan(30);
  expect(cross(440,2)).toBeLessThan(30);
  expect(c.isFree([-210,440])).toBe(false);
  expect(civicWings(b,lower,2025)[0].upperLevels).toBe(2);
  expect(civicVolumeColliders(b,0,-1,lower,2005)).toBeUndefined();
 });
 it('keeps one observed rectangular canopy support solid without an invented opposite column',()=>{
  const b=get(1066977044),e=b.entrances!.value[0],p=entranceColliders(b,e,2025);
  expect(p).toHaveLength(1);
  const c=new CollisionWorld();c.bounds=data.meta.bounds;c.colliders=p.map((p,i)=>({id:'column-'+i,...p}));
  const at=(s:number,d:number):[number,number]=>[e.position[0]+e.normal[1]*s+e.normal[0]*d,e.position[1]-e.normal[0]*s+e.normal[1]*d];
  expect(c.isFree(at(2.65,2.75),.05)).toBe(false);
  expect(c.isFree(at(-2.65,2.75),.05)).toBe(true);
  expect(Math.abs(p[0].polygon[1][0]-p[0].polygon[0][0])).toBeGreaterThan(0);
 });
 it('removes the gatehouse floor fallback without inventing its construction year',()=>{
  const b=get(161888574);
  expect(b.floors.value).toBe(1);expect(b.floors.confidence).toBe('inferred');
  expect(buildingProfile(b).bodyHeight).toBeCloseTo(3.4,5);
  expect(b.completed.value).toBeNull();expect(b.completed.confidence).toBe('unknown');
  // The facade is read from panoramas and held for every era; the house itself is on the satellite image of 1984.
  expect(b.appearance!.value.from).toBe(1985);expect(b.appearance!.confidence).toBe('inferred');
 });
 it('dates the new parish school separately from its earlier wooden predecessor',()=>{
  const b=get(899470613),profile=buildingProfile(b);
  expect(b.completed.value).toBe(2019);expect(b.started.value).toBe(2018);
  expect(b.floors.value).toBe(2);expect(b.verticalProfile!.value.floorHeights[0]).toBeLessThan(2);
  expect(profile.totalHeight).toBeCloseTo(6.5,5);
  for(const year of [1985,2005] as const)expect(stageAt(b,year)).toBe('absent');
  expect(stageAt(b,2025)).toBe('complete');
 });
 it('lights the hipped roof from above in either winding and keeps its ridge at the reported model height',()=>{
  const b=get(899470613),profile=buildingProfile(b),roof=b.civic!.value.hippedRoof!;
  for(const points of [b.footprint,[...b.footprint].reverse()]){
   const g=hippedRoofGeometry(points,profile.bodyHeight,roof.rise,roof.overhang),p=g.positions;
   expect(Math.max(...p.filter((_,i)=>i%3===1))).toBeCloseTo(profile.totalHeight,5);
   expect(Math.hypot(p[15]-p[12],p[17]-p[14])).toBeGreaterThan(10);
   const normals:number[]=[];VertexData.ComputeNormals(p,g.indices,normals);
   expect(normals.every(Number.isFinite)).toBe(true);
   for(let i=1;i<normals.length;i+=3)expect(normals[i]).toBeGreaterThan(0);
  }
 });
});
