import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {Quaternion} from '@babylonjs/core/Maths/math.vector';
import {readFileSync} from 'node:fs';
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
  it('keeps reflected glTF left/right legs on their own pedals for a full crank cycle',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('player',scene),conversion=new TransformNode('glTF-conversion',scene);
    root.position.set(3,5,8);root.rotation.y=1.3;conversion.parent=root;conversion.scaling.x=-1;
    const hips=new TransformNode('Hips',scene);hips.parent=conversion;hips.position.y=1;const nodes=[conversion,hips];
    for(const [side,sign] of [['L',1],['R',-1]] as const){
      let parent=hips;
      for(const [name,x,y] of [['UpperLeg',sign*.12,-.05],['LowerLeg',0,-.43],['Foot',0,-.43],['Foot_end',0,-.1]] as const){const node=new TransformNode(name+'.'+side,scene);node.parent=parent;node.position.set(x,y,0);nodes.push(node);parent=node;}
    }
    const bike=new Bicycle(scene,root,nodes);bike.enabled=true;
    for(let phase=0;phase<32;phase++){
      bike.phase=phase*Math.PI/16;bike.pose();
      for(const [side,sign] of [['L',-1],['R',1]] as const){const joints=bike.debug.joints[side];expect(joints.UpperLeg![0]*sign).toBeGreaterThan(0);expect(joints.LowerLeg![0]*sign).toBeGreaterThan(0);expect(joints.Foot![0]).toBeCloseTo(sign*.17,5);const angle=bike.phase+(sign<0?Math.PI:0);expect(joints.Foot![1]).toBeCloseTo(.39+Math.sin(angle)*.16,5);}
    }
    scene.dispose();engine.dispose();
  });
  it('dates the rink explicitly, renders matching flat grounding and leaves a usable gate',()=>{
    installElevation(dem);expect(courtsAt(data,1985)).toHaveLength(0);expect(courtsAt(data,2005)).toHaveLength(1);
    const court=courtsAt(data,2025)[0];expect(court.evidence).toContain('hockey-solnechnaya-2024');
    const surface=courtSurface(court.points),center=court.points.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]);
    expect(stripHeight(surface,...center as [number,number])).toBeCloseTo(surface.heights[0],8);
    const engine=new NullEngine(),scene=new Scene(engine),collision=new CollisionWorld(),batch=new Batches(scene,[]),m=new StandardMaterial('rink',scene);
    hockeyCourt(court.points,batch,{entryWall:m,rinkBlue:m,metal:m,oxide:m},collision);
    const gate=[(court.points[0][0]+court.points[3][0])/2,(court.points[0][1]+court.points[3][1])/2] as [number,number];
    expect(collision.isFree(gate)).toBe(true);expect(collision.isFree(center as [number,number])).toBe(true);expect(collision.colliders.length).toBeGreaterThan(20);scene.dispose();engine.dispose();
  });
  it('uses only low timber boards in2005, keeping the gate and excluding the modern high net',()=>{
    const old=courtsAt(data,2005)[0],keys:string[]=[],collision=new CollisionWorld();
    hockeyCourt(old.points,{add:(key:string)=>keys.push(key)} as unknown as Batches,{},collision,old.style,old.boardHeight);
    expect(keys.some(k=>k==='rink-old-timber-planks')).toBe(true);expect(keys.some(k=>/rink-(blue|net)/.test(k))).toBe(false);
    expect(collision.colliders.every(c=>c.top-c.bottom<1)).toBe(true);expect(old.evidence).toContain('rink-trv-2005');expect(old.confidence).toBe('inferred');
  });
  it('poses the actual asset hierarchy with independent foot controls and a separate Body pelvis',()=>{
    const glb=readFileSync(new URL('../public/assets/characters/civilian.glb',import.meta.url)),source=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
    const engine=new NullEngine(),scene=new Scene(engine),root=new TransformNode('player',scene),metric=new TransformNode('normalized-reflection',scene);metric.parent=root;metric.scaling.set(-.365,.365,.365);
    const nodes:TransformNode[]=source.nodes.map((n:{name:string;translation?:number[];rotation?:number[];scale?:number[]})=>{const t=new TransformNode(n.name,scene);if(n.translation)t.position.copyFromFloats(...n.translation as [number,number,number]);if(n.rotation)t.rotationQuaternion=Quaternion.FromArray(n.rotation);if(n.scale)t.scaling.copyFromFloats(...n.scale as [number,number,number]);return t;});
    source.nodes.forEach((n:{children?:number[]},i:number)=>n.children?.forEach(c=>nodes[c].parent=nodes[i]));for(const n of nodes)if(!n.parent)n.parent=metric;
    expect(nodes.find(n=>n.name==='Foot.L')!.parent!.name).toBe('Bone');
    const bike=new Bicycle(scene,root,nodes);bike.enabled=true;
    for(let phase=0;phase<32;phase++){
      bike.phase=phase*Math.PI/16;bike.advance(0);bike.pose();const debug=bike.debug;
      expect(bike.meshes).toHaveLength(6);
      for(const side of ['L','R']){
        const j=debug.joints[side],f=j.Foot!,sign=Math.sign(j.UpperLeg![0]),angle=bike.phase+(sign<0?Math.PI:0);
        const pedal=bike.meshes.find(m=>m.name==='bicycle-pedal'&&Math.sign(m.position.x)===sign)!;
        expect(f[0]*sign).toBeGreaterThan(0);
        expect(Math.abs(f[0]-sign*.17)).toBeLessThan(.01);
        expect(j.HeelAxis![2]).toBeLessThan(f[2]-.5);
        // Heel control to the ball of the sneaker, measured on the weighted GLB.
        expect(f[1]-.022).toBeCloseTo(pedal.position.y+.011,2);
        expect(f[2]+.113).toBeCloseTo(pedal.position.z,2);
        expect(pedal.position.y).toBeCloseTo(.39+.16*Math.sin(angle));
        expect(pedal.position.z).toBeCloseTo(-.03+.16*Math.cos(angle));
        expect(j.MiddleHand![1]).toBeGreaterThan(1.08);
        expect(j.Fingers![1]).toBeLessThan(1.08);
        expect(Math.abs(j.MiddleHand![2]-.45)).toBeLessThan(.018);
      }
    }
    scene.dispose();engine.dispose();
  });
});
