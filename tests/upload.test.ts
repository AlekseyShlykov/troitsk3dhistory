import {describe,expect,it} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {Mesh} from '@babylonjs/core/Meshes/mesh';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData';
import {CreateSphere} from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import {indexCount,placeInstances,quietly,releaseArrays,shareShape,uploadCompact} from '../src/world/upload';

describe('hand-over of finished meshes to the graphics card',()=>{
  const world=()=>{const engine=new NullEngine();return {engine,scene:new Scene(engine)};};
  it('flags what has been drawn, whatever kind of material it has',()=>{
    const {engine,scene}=world(),plain=CreateSphere('plain',{},scene),shader=CreateSphere('shader',{},scene);
    plain.material=new StandardMaterial('m',scene);
    let dirty=0;
    plain.subMeshes[0]._getDrawWrapper(undefined,true)!.defines={markAllAsDirty:()=>{dirty++;}} as never;
    shader.subMeshes[0]._getDrawWrapper(undefined,true)!.defines='#define OWN';
    expect(quietly(scene,()=>7)).toBe(7);expect(dirty).toBe(1);
    expect(()=>quietly(scene,()=>{throw new Error('broken step');})).toThrow('broken step');
    expect(scene.blockMaterialDirtyMechanism).toBe(false);
    scene.dispose();engine.dispose();
  });
  it('keeps directions and tints to within a step of the small numbers',()=>{
    const {engine,scene}=world(),source=VertexData.ExtractFromMesh(CreateSphere('s',{segments:8},scene)),colours=source.positions!.length/3;
    source.colors=Array.from({length:colours*4},(_,i)=>i%4===3?1:(i%97)/97);
    for(const fine of [false,true]){
      const mesh=new Mesh('compact',scene),data=new VertexData();Object.assign(data,source);
      uploadCompact(mesh,data,fine);
      const normals=mesh.getVerticesData('normal')!,tints=mesh.getVerticesData('color')!;
      expect(normals.length).toBe(source.normals!.length);
      expect(Math.max(...Array.from(normals,(v,i)=>Math.abs(v-source.normals![i])))).toBeLessThan(fine?1e-4:.0085);
      expect(Math.max(...Array.from(tints,(v,i)=>Math.abs(v-source.colors![i])))).toBeLessThan(.0025);
      expect(mesh.getTotalIndices()).toBe(source.indices!.length);
    }
    scene.dispose();engine.dispose();
  });
  it('draws one shape in several places without a second copy, and still counts it after the arrays go',()=>{
    const {engine,scene}=world(),first=CreateSphere('car',{segments:4},scene),second=shareShape(first,'car-elsewhere');
    expect(second.geometry).not.toBe(first.geometry);
    expect(second.getVertexBuffer('position')).toBe(first.getVertexBuffer('position'));
    const at=(x:number)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]);
    placeInstances(first,at(-500));placeInstances(second,at(500));
    expect(first.getBoundingInfo().boundingBox.maximumWorld.x).toBeLessThan(-490);
    expect(second.getBoundingInfo().boundingBox.minimumWorld.x).toBeGreaterThan(490);
    const count=first.getTotalIndices();first.isPickable=second.isPickable=false;
    releaseArrays([first,second]);
    expect(indexCount(first)).toBe(count);expect(indexCount(second)).toBe(count);
    // The last copy to leave must not take the vertices of the model with it.
    const users=(mesh:typeof first)=>['position','normal','uv'].map(kind=>mesh.geometry!.getVertexBuffer(kind)!.getBuffer()!.references);
    expect(users(first)).toEqual([2,2,2]);const third=shareShape(first,'car-again');expect(users(first)).toEqual([3,3,3]);third.dispose();expect(users(first)).toEqual([2,2,2]);
    first.dispose();expect(second.getVertexBuffer('position')).toBeTruthy();expect(second.getTotalVertices()).toBeGreaterThan(0);
    scene.dispose();engine.dispose();
  });
});
