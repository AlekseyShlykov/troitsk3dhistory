import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {chunkGround} from '../src/environment/mesh-chunks';
import {Batches} from '../src/environment/batch';
const triangles=(meshes:Mesh[])=>meshes.flatMap(m=>{const p=m.getVerticesData('position')!,n=m.getVerticesData('normal')!,uv=m.getVerticesData('uv')!,idx=m.getIndices()!,result:string[]=[];for(let i=0;i<idx.length;i+=3)result.push(Array.from(idx.slice(i,i+3)).flatMap(v=>[...p.slice(v*3,v*3+3),...n.slice(v*3,v*3+3),...uv.slice(v*2,v*2+2)]).join(','));return result;}).sort();
describe('resident static geometry with local render bounds',()=>{
 it('preserves every ground triangle, normal and UV across tile seams',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),m=MeshBuilder.CreateGround('terrain',{width:220,height:220,subdivisions:110},scene),mat=new StandardMaterial('grass',scene);m.material=mat;
  const original=triangles([m]),tiles=chunkGround(m,80);expect(tiles.length).toBeGreaterThan(4);expect(triangles(tiles)).toEqual(original);expect(tiles.every(t=>t.material===mat)).toBe(true);scene.dispose();engine.dispose();
 });
 it('retains every instance with independent GPU matrix bindings per spatial batch',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[],batch=new Batches(scene,meshes),mat=new StandardMaterial('trim',scene);
  for(let i=0;i<300;i++)batch.add('windows','box',mat,new Vector3(i<180?-400:400,4,i%10),Vector3.One());
  batch.finish();expect(meshes).toHaveLength(2);expect(meshes.reduce((n,m)=>n+m.thinInstanceCount,0)).toBe(300);expect(meshes[0].geometry===meshes[1].geometry).toBe(false);
  expect(meshes[0].getVerticesData('position')).toEqual(meshes[1].getVerticesData('position'));
  for(const [i,mesh] of meshes.entries()){const buffer=mesh.getVertexBuffer('world0')!.getData() as Float32Array;expect(buffer).toBeInstanceOf(Float32Array);expect(buffer.length).toBe(mesh.thinInstanceCount*16);expect(buffer[12]).toBe(i===0?-400:400);}
  expect(meshes[0].getVertexBuffer('world0')).not.toBe(meshes[1].getVertexBuffer('world0'));
  for(const mesh of meshes)expect(mesh.getBoundingInfo().boundingBox.maximumWorld.x-mesh.getBoundingInfo().boundingBox.minimumWorld.x).toBeLessThan(5);scene.dispose();engine.dispose();
 });
});
