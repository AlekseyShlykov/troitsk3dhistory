import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
import {installElevation} from '../src/world/elevation';
import type {WorldData,Year,Point} from '../src/world/types';
import {inPolygon,nearestOnSegment} from '../src/world/math';
import {buildingModelsAt} from '../src/buildings/presentation';
import {entranceDesign,entryRise,entranceColliders} from '../src/buildings/entrance';
import {parkingAt,parkingKerbs} from '../src/environment/parking';
import {roadsAt} from '../src/timeline/environment';
import {eraGeometry} from '../src/buildings/era-model';
import {CollisionWorld} from '../src/player/collision';
import {stageAt} from '../src/timeline/snapshot';

const data=raw as unknown as WorldData;
installElevation(dem as never);
const models=(y:Year)=>buildingModelsAt(data,y);
const at=(n:number,y:Year)=>models(y).find(b=>b.address==='Солнечная улица, '+n);
describe('Солнечная, 10, 12 и 14',()=>{
 it('привязывает подходы к оси входа и нижней ступени с обеих сторон башен',()=>{
  for(const year of [1985,2005,2025] as const){
   const roads=roadsAt(data,year);
   for(const n of [10,12,14]){
    const b=at(n,year);
    if(year===1985&&n!==14){expect(b).toBeUndefined();continue;}
    expect(b!.entrances!.value).toHaveLength(n===14?3:2);
    for(const [i,e] of b!.entrances!.value.entries()){
     const path=roads.find(r=>r.id==='observed-entry-'+b!.osmId+'-'+(i+1))!;
     const style=entranceDesign(b!,e),run=style.landingDepth+style.steps*style.tread;
     expect(path.points[0]).toEqual(e.position);
     const [nx,nz]=e.normal,[x,z]=e.position;
     const foot:Point=[x+nx*run,z+nz*run];
     const gap=Math.min(...path.points.slice(1).map((end,j)=>{
      const p=nearestOnSegment(foot,path.points[j],end);
      return Math.hypot(p[0]-foot[0],p[1]-foot[1]);
     }));
     expect(gap).toBeLessThan(.002);
     expect(entryRise(style,0,style.depth+.2)).toBe(style.landingHeight);
     expect(entryRise(style,0,run+.01)).toBeNull();
    }
   }
  }
 });
 it('различает остекление, крыльца, круглое окно и современный пандус',()=>{
  for(const n of [10,12]){
   const b=at(n,2025)!,old=at(n,2005)!,e=b.entrances!.value[1],d=entranceDesign(b,e);
   const detail=b.towerDetail!.value;
   expect(detail.loggias!.openShare).toBeLessThan(old.towerDetail!.value.loggias!.openShare!);
   expect(detail.groundFloors!.filter(g=>g.kind==='ribbon')).toHaveLength(4);
   expect(entranceDesign(b).front).toBe(n===10?'glazed':'civic');
   expect(entranceDesign(old).canopy?.sign).toBeUndefined();
   expect(entranceDesign(old,old.entrances!.value[1]).rampSide).toBe(0);
   expect(d.rampSide).toBe(-1);
   const wall=entranceColliders(b,e,2025)[0];
   expect(Boolean(wall.opening)).toBe(n===10);
   expect(entryRise(d,-8.5,2.2)).toBeCloseTo(d.landingHeight/2);
   for(const s of [-8,-5,-2])expect(entryRise(d,s,1.6)!+entryRise(d,s,2.8)!).toBeCloseTo(d.landingHeight);
  }
  expect(entranceDesign(at(14,2025)!).front).toBe('garden');
  for(const year of [1985,2005] as const)expect(entranceDesign(at(14,year)!).serviceDoor).toBeUndefined();
 });
 it('оставляет проходы между дорожками, зеленью и парковочными карманами',()=>{
  const parking=parkingAt(data,2025).filter(p=>p.id.startsWith('sun-')||p.id.startsWith('yards-14-'));
  expect(parking).toHaveLength(6);
  for(const p of parking){
   expect(parkingKerbs(p).length).toBeGreaterThan(0);
   for(const t of data.environment!.trees)if(t.to===2025)expect(inPolygon(t.position,p.points),p.id+' '+t.id).toBe(false);
  }
  const route=(year:Year)=>roadsAt(data,year).find(r=>r.id==='street-review-12-east-walk')!;
  expect(route(2025).width).toBeGreaterThan(route(2005).width);
  expect(route(2025).surface).toBe('paving_stones');
  expect(route(2005).surface).toBe('asphalt');
  expect(parkingAt(data,1985).some(p=>p.id.startsWith('sun-'))).toBe(false);
 });
});
it('сохраняет каркас Центральной, 28 и пропускает на четыре площадки после завершения строительства',()=>{
 for(const y of [1985,2005,2025] as const){
  const b=models(y).find(b=>b.osmId===44104629)!;
  if(y===1985){expect(stageAt(b,y)).toBe('construction');continue;}
  expect(b.towerDetail!.value.groundFloors).toEqual([]);
  const g=eraGeometry(b,y)!,collision=new CollisionWorld();
  collision.colliders.push(...g.colliders);
  for(const [edge,s,d] of [[3,5.9,.95],[7,7,2.5],[4,18,2.9],[0,15,1.45]]){
   const [x,z]=b.footprint[edge],[u,v]=b.footprint[(edge+1)%b.footprint.length],len=Math.hypot(u-x,v-z);
   const p:Point=[x+((u-x)*s+(v-z)*d)/len,z+((v-z)*s-(u-x)*d)/len];
   expect(collision.isFree(p,.4),y+' edge '+edge).toBe(true);
   expect(g.surfaces.some(q=>inPolygon(p,[q.points[0],q.points[1],q.points[3],q.points[2]]))).toBe(true);
  }
 }
});
