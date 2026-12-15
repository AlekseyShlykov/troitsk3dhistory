import {describe,it,expect} from 'vitest';
import raw from '../public/data/world.json';
import plan from '../data/overrides/sirenevy-boulevard.json';
import {sirenevyBoulevard,boulevardRoutes,boulevardPaving} from '../src/environment/sirenevy-boulevard';
import {landmarksAt,roadsAt} from '../src/timeline/environment';
import {circleCollider,landmarkPoint} from '../src/environment/public-spaces';
import {streetGround} from '../src/environment/street-ground';
import {CollisionWorld} from '../src/player/collision';
import {lampLayout} from '../src/environment/lamp-layout';
import type {WorldData} from '../src/world/types';

const data=raw as unknown as WorldData;
describe('brick aperture at the bookshop',()=>{
  const wall=landmarksAt(data,2025).find(l=>l.kind==='circle-stair')!;
  const c=circleCollider(wall),world=new CollisionWorld(),y=c.opening!.y;
  world.colliders.push(c);
  for(const direction of [-1,1])it('passes both player and chase camera in direction '+direction,()=>{
    const [x,z]=landmarkPoint(wall,0,-direction*6),[a,b]=landmarkPoint(wall,0,direction*6);
    const result=world.moveAir([x,y-.875,z],[a-x,0,b-z],.32,1.75);
    expect(result[0]).toBeCloseTo(a);expect(result[2]).toBeCloseTo(b);
    expect(world.cameraDistance([x,y+.45,z],[a,y+.45,b])).toBeCloseTo(12);
    expect(world.cameraDistance([x,y+2,z],[a,y+2,b])).toBeLessThan(6);
    expect(world.cameraDistance([x,y-2,z],[a,y+2,b])).toBeCloseTo(Math.hypot(12,4));
  });
  it('keeps the sill, curved rim, and overhead masonry solid',()=>{
    expect(world.isFree(wall.position)).toBe(false);
    expect(world.isFree(wall.position,.32,y-2,y-.25)).toBe(false);
    expect(world.isFree(wall.position,.32,y+.35,y+2.1)).toBe(false);
    expect(world.isFree(landmarkPoint(wall,1.55,0),.32,y-.875,y+.875)).toBe(false);
    expect(world.isFree(landmarkPoint(wall,.7,0),.32,y-.875,y+.875)).toBe(true);
  });
});
describe('Sirenevy promenade',()=>{
  for(const year of [1985,2005,2025] as const)it('keeps dated furnishings and two aligned routes in '+year,()=>{
    const landmarks=landmarksAt(data,year),model=sirenevyBoulevard(year,landmarks),old=year===1985,modern=year===2025;
    expect(model.layers.some(l=>l.id==='sirenevy-island')).toBe(old);
    expect(landmarks.some(l=>l.id==='bookshop-planter-0')).toBe(!old);
    expect(model.colliders.some(c=>c.id==='sirenevy-sundial-plinth')).toBe(!old);
    expect(model.parts.some(p=>p.profile&&p.mat===(modern?'silver':'gold'))).toBe(!old);
    expect(model.layers.some(l=>l.id==='sirenevy-fountain-circle')).toBe(modern);
    expect(model.parts.some(p=>p.mat==='spray')).toBe(modern);
    expect(model.parts.every(p=>p.at.every(Number.isFinite)&&p.size.every(n=>n>0))).toBe(true);
    const roads=roadsAt(data,year).filter(r=>r.id===plan.main||r.id===plan.side);
    expect(roads).toHaveLength(2);
    const streets=streetGround(roads,[],boulevardRoutes);
    for(const r of roads){
      expect(Math.max(...r.points.map(p=>p[1]))).toBeGreaterThan(620);
      expect(r.surface).toBe(modern?'paving_stones':'concrete');
      const quads=streets.layers.find(l=>l.id===r.id)!.quads;
      expect(boulevardPaving(r.id,quads,year)).toBe(modern?'alley':old?'slabs':'aged');
      const q=quads[0],uv=q.surfaceUV!;
      expect(Math.abs(uv(...q.points[0])[1]-uv(...q.points[1])[1])*8).toBeCloseTo(r.width,2);
    }
    const lamps=lampLayout(data,year,()=>true).filter(l=>l.id.startsWith('light-'+plan.main)&&l.position[1]>150);
    expect(lamps.length).toBeGreaterThan(8);
    expect(lamps.every(l=>l.style===(modern?'twin':l.position[1]>530?'lantern':'globe'))).toBe(true);
  });
});
