import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Bicycle} from '../src/player/bicycle';
import {movementConfig} from '../src/player/config';
import {commentPlace,validateComment} from '../src/comments/place';
import {courtsAt,courtSurface,hockeyCourt} from '../src/environment/courts';
import {Batches} from '../src/environment/batch';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {CollisionWorld} from '../src/player/collision';
import {installElevation} from '../src/world/elevation';
import {stripHeight} from '../src/environment/surfaces';
import type {WorldData} from '../src/world/types';
import raw from '../public/data/world.json';
import dem from '../public/data/elevation.json';
const data=raw as unknown as WorldData;
describe('place discussions',()=>{
  it('keeps a building thread stable across movement and uses consistent outdoor cells',()=>{
    const b=data.buildings[0],origin=data.meta.origin;
    expect(commentPlace([1,2],origin,b).id).toBe(commentPlace([10,20],origin,b).id);
    expect(commentPlace([1,2],origin).id).toBe(commentPlace([9,9],origin).id);
    expect(commentPlace([1,2],origin).id).not.toBe(commentPlace([11,2],origin).id);
    expect(commentPlace([1,2],origin).coordinates[1]).toBeCloseTo(origin.lat,3);
  });
  it('requires a signature, text and an actual timeline year',()=>{
    expect(validateComment({author:' Имя ',body:' Текст ',year:2005})).toEqual({author:'Имя',body:'Текст',year:2005});
    expect(()=>validateComment({author:' ',body:'Текст',year:2025})).toThrow();
    expect(()=>validateComment({author:'Имя',body:'x'.repeat(2001),year:2025})).toThrow();
  });
});
describe('riding and observed sports geometry',()=>{
  it('rides at three times running speed and rotates wheels only with distance travelled',()=>{
    expect(movementConfig.bikeSpeed).toBe(movementConfig.runSpeed*3);expect(movementConfig.bikeSpeed*3.6).toBeCloseTo(75.6,10);expect(movementConfig.walkSpeed).toBe(4.5);expect(movementConfig.runSpeed).toBe(7);
    const engine=new NullEngine(),scene=new Scene(engine),bike=new Bicycle(scene,new TransformNode('player',scene),[]);
    bike.enabled=true;bike.advance(2);const before=bike.debug;bike.advance(0);expect(bike.debug).toEqual(before);bike.advance(-2);expect(bike.debug.wheelAngle).toBeCloseTo(0,10);bike.enabled=false;expect(bike.debug.visible).toBe(false);scene.dispose();engine.dispose();
  });
  it('dates the rink explicitly, renders matching flat grounding and leaves a usable gate',()=>{
    installElevation(dem);expect(courtsAt(data,1985)).toHaveLength(0);expect(courtsAt(data,2005)).toHaveLength(0);
    const court=courtsAt(data,2025)[0];expect(court.evidence).toContain('hockey-solnechnaya-2024');
    const surface=courtSurface(court.points),center=court.points.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]);
    expect(stripHeight(surface,...center as [number,number])).toBeCloseTo(surface.heights[0],8);
    const engine=new NullEngine(),scene=new Scene(engine),collision=new CollisionWorld(),batch=new Batches(scene,[]),m=new StandardMaterial('rink',scene);
    hockeyCourt(court.points,batch,{entryWall:m,rinkBlue:m,metal:m,oxide:m},collision);
    const gate=[(court.points[0][0]+court.points[3][0])/2,(court.points[0][1]+court.points[3][1])/2] as [number,number];
    expect(collision.isFree(gate)).toBe(true);expect(collision.isFree(center as [number,number])).toBe(true);expect(collision.colliders.length).toBeGreaterThan(20);scene.dispose();engine.dispose();
  });
});
