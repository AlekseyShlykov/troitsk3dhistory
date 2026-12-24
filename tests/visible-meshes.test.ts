import {describe,expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {VisibleMeshes} from '../src/world/visible-meshes';

describe('choice of meshes for a frame',()=>{
  it('keeps what the camera sees and whatever can move, and follows added and removed meshes',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),camera=new FreeCamera('eye',Vector3.Zero(),scene),visible=new VisibleMeshes(scene);
    const box=(name:string,x:number,z:number,still=true)=>{const m=CreateBox(name,{size:1},scene);m.position.set(x,0,z);m.computeWorldMatrix(true);if(still)m.freezeWorldMatrix();return m;};
    camera.setTarget(new Vector3(0,0,10));
    for(let i=0;i<400;i++)box('b'+i,Math.sin(i*2.4)*i/2,Math.cos(i*2.4)*i/2);
    box('car',0,-50,false);
    scene.updateTransformMatrix(true);scene.setTransformMatrix(camera.getViewMatrix(true),camera.getProjectionMatrix(true));
    const names=()=>{const f=visible.collect();return f.data.slice(0,f.length).map(m=>m.name).sort();};
    const expected=()=>scene.meshes.filter(m=>!m.isWorldMatrixFrozen||m.getBoundingInfo().boundingSphere.isInFrustum(scene.frustumPlanes)).map(m=>m.name).sort();
    const first=names();
    expect(first).toEqual(expected());expect(first).toContain('car');expect(first.length).toBeLessThan(250);
    const seen=scene.getMeshByName(first[0])!;seen.dispose();box('new',0,9);box('behind',0,-9);
    expect(names()).toEqual(expected());expect(names()).toContain('new');expect(names()).not.toContain('behind');expect(names()).not.toContain(first[0]);
    // Whole sectors leave and arrive between two frames.
    for(const m of scene.meshes.filter((_,i)=>i%3===0))m.dispose();
    for(let i=0;i<150;i++)box('n'+i,Math.cos(i*1.7)*i/3,Math.sin(i*1.7)*i/3);
    expect(names()).toEqual(expected());
    scene.dispose();engine.dispose();
  });
});
