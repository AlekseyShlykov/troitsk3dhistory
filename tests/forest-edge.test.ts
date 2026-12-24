import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import config from '../data/overrides/forest-2026-12-22.json';
import {snapshot,stageAt} from '../src/timeline/snapshot';
import {fencesAt,landAt,roadsAt,spacesAt,sportsAt} from '../src/timeline/environment';
import {groundPlan} from '../src/environment/ground-plan';
import {walkKerbs} from '../src/environment/public-spaces';
import {fenceColliders} from '../src/environment/fences';
import {crossSection,isPedestrian,isUnpaved,stripHeight} from '../src/environment/surfaces';
import {CollisionWorld} from '../src/player/collision';
import {inLand,inPolygon} from '../src/world/math';
import {installElevation} from '../src/world/elevation';
import type {WorldData,Point} from '../src/world/types';

const data=raw as unknown as WorldData;
installElevation(dem);
const years=[1985,2005,2025] as const;
describe('Лес у Октябрьского и покрытия дворов',()=>{
 for(const y of years)it('оставляет проходы по просекам и различает покрытия '+y,()=>{
  const roads=roadsAt(data,y);
  const city=new CollisionWorld();
  city.bounds=data.meta.bounds;
  city.areas=data.meta.playableAreas;
  for(const f of fencesAt(data,y))city.colliders.push(...fenceColliders(f));
  for(const b of snapshot(data,y))city.colliders.push({id:b.id,polygon:b.footprint,bottom:-50,top:100});
  const old=landAt(data,y).filter(l=>l.stand==='mature'),inOld=(p:[number,number])=>old.some(l=>inLand(p,l));
  expect(inOld([120,1350])).toBe(true);
  expect(inOld([404,1423])).toBe(y!==2025);
  for(const k of Object.keys(config.trails)){
   const r=roads.find(r=>r.id==='osm-way-'+k)!;
   expect(isUnpaved(r),k).toBe(true);
   for(let i=1;i<r.points.length;i++){
    const [x,z]=r.points[i-1],[u,v]=r.points[i];
    for(let n=0;n<=20;n++)expect(city.isFree([x+(u-x)*n/20,z+(v-z)*n/20],.32),k).toBe(true);
   }
  }
  for(const r of roads){
   const sides=crossSection(r).kerbSides??[];
   if(isUnpaved(r))expect(sides,r.id).toHaveLength(0);
   else if(isPedestrian(r)&&r.kind!=='steps')expect(sides.length,r.id).toBeGreaterThan(0);
  }
  expect(spacesAt(data,y).filter(s=>walkKerbs(s).length).length).toBeGreaterThan(30);
  expect(sportsAt(data,y).some(s=>s.kind==='volleyball'&&!s.id.startsWith('quarter-'))).toBe(y===2025);
 });
 it('показывает технический корпус без квартир и сад только после открытия',()=>{
  const b=data.buildings.find(b=>b.osmId===44104633)!;
  expect(inPolygon([406.4,1219],b.footprint)).toBe(true);
  expect(b.floors.value).toBe(1);
  expect(b.eraModel!.value.parts.some(p=>p.kind==='pane')).toBe(false);
  expect(b.wallFinishes!.value[0].windowColumns).toEqual([]);
  expect(years.map(y=>stageAt(b,y))).toEqual(['absent','complete','complete']);
  const garden=data.buildings.find(b=>b.osmId===1295662817)!;
  expect(years.map(y=>stageAt(garden,y))).toEqual(['absent','absent','complete']);
 });
 it('совмещает ограду и покрытие Пионерской, оставляет свободной калитку',()=>{
  const f=fencesAt(data,2025).find(f=>f.id==='st-pionerskaya-fence-5-2025')!;
  const route=roadsAt(data,2025).find(r=>r.id==='st-pionerskaya-path-4')!;
  const collision=new CollisionWorld();collision.bounds=data.meta.bounds;
  collision.colliders.push(...fenceColliders(f));
  expect(collision.isFree(route.points[0],.4)).toBe(true);
  const group=data.environment!.objects.filter(o=>o.id.startsWith('st-pionerskaya-play-2-2025-'));
  expect(group.length).toBe(7);
  for(const o of group)expect(inPolygon(o.position,f.points),o.id).toBe(true);
  const a=f.points[0],b=f.points[1],s=group.find(o=>o.kind==='play-surface')!;
  expect(Math.hypot(a[0]-b[0],a[1]-b[1])).toBeCloseTo(s.width!,2);
  expect(Math.atan2(a[1]-b[1],b[0]-a[0])).toBeCloseTo(s.yaw!,3);
 });
 it('сохраняет асфальт над резиновым покрытием даже при ошибочном контуре',()=>{
  const road=roadsAt(data,2025).find(r=>r.id==='osm-way-41817331')!;
  const p:Point=[860,905.25];
  const minimal={...data,roads:[road],environment:{paths:[],removed_ids:[],objects:[
   {id:'oversize',kind:'play-surface',position:p,width:18,depth:12,yaw:.7,from:2025,to:2025}
  ]}} as unknown as WorldData;
  const {layers}=groundPlan(minimal,2025,[],new Map(),{layers:[],parts:[],decks:[],colliders:[]});
  expect(layers.filter(l=>l.quads.some(q=>stripHeight(q,...p)!==null)).map(l=>l.material)).toEqual(['asphalt']);
  expect(layers.find(l=>l.id==='oversize')!.quads.length).toBeGreaterThan(0);
 });
});
