import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import raw from '../public/data/world.json';
import {roadsNear} from './helpers/near';
import dem from '../public/data/elevation.json';
import {installElevation} from '../src/world/elevation';
import {terrainHeight,seeded} from '../src/world/math';
import {stageAt,snapshot} from '../src/timeline/snapshot';
import {spacesAt,landmarksAt,roadsAt} from '../src/timeline/environment';
import {polygonGround,stairGround,landmarkPoint} from '../src/environment/public-spaces';
import {surfaceMesh,roadClearance,roadDistance} from '../src/environment/generator';
import {stripHeight} from '../src/environment/surfaces';
import {CollisionWorld} from '../src/player/collision';
import {World} from '../src/world/world';
import type {WorldData,Point} from '../src/world/types';
const data=raw as unknown as WorldData;
installElevation(dem);

describe('district expansion and evidence boundaries',()=>{
 it('keeps the overlap traversable and stops fast movement at the diagonal research boundary',()=>{
  const c=new CollisionWorld();c.bounds=[-20,-20,40,40];c.areas=[[[-10,-10],[10,-10],[10,10],[-10,10]],[[8,-5],[25,-5],[20,20],[8,20]]];
  expect(c.move([5,0],[12,0])[0]).toBeCloseTo(17,3);
  const stopped=c.move([18,10],[30,30]);expect(c.isFree(stopped)).toBe(true);expect(stopped[0]).toBeLessThan(23);expect(stopped[1]).toBeLessThan(20);
  const scope=new CollisionWorld();scope.bounds=data.meta.bounds;scope.areas=data.meta.playableAreas;
  expect(scope.isFree([270,760])).toBe(true);expect(scope.isFree([720,370])).toBe(true);
  expect(scope.isFree([885,580])).toBe(true);expect(scope.isFree([890,820])).toBe(true);
  // Pushkovykh extension (2026-12-08): Shkolnaya is inside; the industrial zone east of Central is not.
  expect(scope.isFree([760,780])).toBe(true);expect(scope.isFree([1250,860])).toBe(true);expect(scope.isFree([1900,900])).toBe(false); // 2026-12-09: scope reaches Kaluzhskoe shosse
 });
 it('separates dated completion, construction and unobserved historical presence',()=>{
  const get=(id:string)=>data.buildings.find(b=>b.id==='osm-way-'+id)!;
  expect(stageAt(get('84301838'),1985)).toBe('complete');
  expect(stageAt(get('41902200'),1985)).toBe('construction');expect(stageAt(get('41902200'),2005)).toBe('complete');
  expect(stageAt(get('138973020'),1985)).toBe('absent');expect(stageAt(get('138973020'),2005)).toBe('absent');expect(stageAt(get('138973020'),2025)).toBe('complete');
  expect(get('44104666').floors.value).toBe(9);expect(get('144481259').floors.value).toBe(17);
  expect(get('138966478').civic!.value.lowerHeight).toBeLessThan(get('138966478').height.value/2);
  // Buildings seen only in 2025 (demolished 1985-only houses of the 2026-12-22 review have observedPeriods [1985]).
  const unknown=data.buildings.filter(b=>b.observedPeriods?.length===1&&b.observedPeriods[0]===2025&&b.completed.value===null);
  // 2026-12-08: many former 2025-only volumes now carry a separate 2005 observation; the rest stay out of 1985.
  expect(unknown.length).toBeGreaterThan(0);expect(snapshot(data,1985).some(b=>unknown.some(u=>u.id===b.id))).toBe(false);
 });
 it('retains dated pedestrian boulevard evidence without backdating modern monuments',()=>{
  for(const y of [1985,2005,2025] as const)expect(roadsAt(data,y).some(r=>r.name.includes('Сиреневый')&&['pedestrian','footway'].includes(r.kind))).toBe(true);
  expect(spacesAt(data,1985)[0].style).toBe('slabs');expect(spacesAt(data,2005)[0].style).toBe('worn-slabs');
  expect(landmarksAt(data,2005).some(l=>['mns','globe-fountain'].includes(l.kind))).toBe(false);
  expect(landmarksAt(data,2025).some(l=>l.kind==='globe-fountain')).toBe(true);
  for(const t of data.environment!.trees.filter(t=>t.id.startsWith('extension-')))expect(roadDistance(t.position,roadsAt(data,2025)),t.id).toBeGreaterThanOrEqual(.69);
 });
 it('lights concave plaza paving from above and grounds on its exact visible triangles',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),q=polygonGround([[0,0],[18,0],[18,8],[7,8],[7,17],[0,17]],.08),mesh=surfaceMesh(scene,'plaza-test',q,new StandardMaterial('m',scene));
  const normals=mesh.getVerticesData('normal')!;
  expect(normals.filter((_,i)=>i%3===1).every(y=>y>.9)).toBe(true);
  for(const s of q){const p=s.points,x=(p[0][0]+p[1][0]+p[2][0])/3,z=(p[0][1]+p[1][1]+p[2][1])/3;expect(stripHeight(s,x,z)).toBeCloseTo((s.heights[0]+s.heights[1]+s.heights[2])/3,7);}
  scene.dispose();engine.dispose();
 });
 it('keeps the bridge passage below usable while allowing the stairs to reach its deck',()=>{
  const l=landmarksAt(data,2025).find(l=>l.kind==='circle-stair')!,q=stairGround(l),engine=new NullEngine(),scene=new Scene(engine),world=new World(scene,data);
  // Use the same grounding surfaces that generation installs, without WebGL textures.
  (world as unknown as {surfaces:typeof q}).surfaces=q;
  const bridge=landmarkPoint(l,7,1.8),base=terrainHeight(...l.position)+.08;
  expect(world.heightAt(...bridge)).toBeLessThan(base+1);
  expect(world.heightAt(...bridge,base+3.65)).toBeCloseTo(base+3.755,6);
  const steps=q.filter(s=>s.minimumApproachHeight===undefined);expect(steps.length).toBe(22);
  for(let i=1;i<steps.length;i++)expect(steps[i].heights[0]-steps[i-1].heights[0]).toBeLessThan(.2);
  scene.dispose();engine.dispose();
 });
 it('preserves exact path clearances with the faster spatial road lookup',()=>{
  const roads=roadsAt(data,2025),clear=roadClearance(roads),random=seeded(731),b=data.meta.bounds;
  const points:Point[]=Array.from({length:800},()=>[b[0]+random()*(b[2]-b[0]),b[1]+random()*(b[3]-b[1])]);
  for(const r of roads)for(const p of [r.points[0],r.points.at(-1)!])points.push(p);
  // The exact distance is the oracle. A road whose grown bounding box misses the
  // point is at least 2.4 m away, so leaving it out cannot change the answer.
  const near=roadsNear(roads,2.4);
  expect(points.filter(p=>clear(p)!==roadDistance(p,near(p))>=2.4)).toEqual([]);
 },15000);
});
