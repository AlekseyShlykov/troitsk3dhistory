import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial';
import type {Mesh} from '@babylonjs/core/Meshes/mesh';
import {Color3} from '@babylonjs/core/Maths/math.color';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer';
import {chunkGround} from '../src/environment/mesh-chunks';
import {Batches} from '../src/environment/batch';
const triangles=(meshes:Mesh[])=>meshes.flatMap(m=>{const p=m.getVerticesData('position')!,n=m.getVerticesData('normal')!,uv=m.getVerticesData('uv')!,idx=m.getIndices()!,result:string[]=[];for(let i=0;i<idx.length;i+=3)result.push(Array.from(idx.slice(i,i+3)).flatMap(v=>[...p.slice(v*3,v*3+3),...n.slice(v*3,v*3+3),...uv.slice(v*2,v*2+2)]).join(','));return result;}).sort();
describe('resident static geometry with local render bounds',()=>{
 it('groups street planting by material and keeps the dense forest tiles local',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[],batch=new Batches(scene,meshes);
  const bark=new StandardMaterial('bark',scene),birch=new StandardMaterial('birch',scene);
  for(const species of ['spruce','broadleaf','birch']){
   batch.add('observed-trunks-'+species,'cylinder',species==='birch'?birch:bark,Vector3.Zero(),Vector3.One());
  }
  // Two sparse cells west of zero and two dense cells to the east.
  for(const x of [-140,-30,30,150])for(let i=0;i<(x<0?10:100);i++){
   batch.add('canopy-1','sphere',bark,new Vector3(x,10,i%12),Vector3.One());
  }
  batch.finish();
  const trunks=meshes.filter(m=>m.name.startsWith('observed-trunks')&&!m.name.endsWith('-far'));
  expect(trunks).toHaveLength(2);
  expect(trunks.find(m=>m.material===bark)?.thinInstanceCount).toBe(2);
  expect(trunks.find(m=>m.material===birch)?.thinInstanceCount).toBe(1);
  const near=meshes.filter(m=>m.name.startsWith('canopy-')&&!m.name.endsWith('-far')),far=meshes.filter(m=>m.name.startsWith('canopy-')&&m.name.endsWith('-far'));
  expect(near.map(m=>m.thinInstanceCount)).toEqual([20,100,100]);
  // The same trees stand in the distance, with fewer triangles and the same outline.
  expect(far.map(m=>m.thinInstanceCount)).toEqual([20,100,100]);
  for(const [i,m] of far.entries()){
   expect(m.getTotalIndices()).toBeLessThan(near[i].getTotalIndices()/2);
   expect(m.isBlocked).toBe(true);
   const a=m.getBoundingInfo().boundingBox.maximumWorld,b=near[i].getBoundingInfo().boundingBox.maximumWorld;
   expect(Math.abs(a.y-b.y)).toBeLessThan(.12);
  }
  scene.dispose();engine.dispose();
 });
 it('keeps rows of different paint in one batch, each instance with its own colour',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[],batch=new Batches(scene,meshes),white=new StandardMaterial('fence-paint',scene);
  const green=Color3.FromHexString('#2f6e4a'),grey=Color3.FromHexString('#808080');
  for(let i=0;i<1200;i++)batch.add('fence-posts','box',white,new Vector3(i<600?-400:400,1,i%10),Vector3.One(),0,0,i%3?green:grey);
  batch.finish();
  expect(meshes.map(m=>m.thinInstanceCount)).toEqual([600,600]);
  for(const mesh of meshes){
   const colours=mesh.getVertexBuffer(VertexBuffer.ColorInstanceKind)!.getData() as Float32Array;
   expect(colours.length).toBe(600*4);
   for(let i=0;i<600;i++)expect(colours[i*4]).toBeCloseTo(i%3?green.r:grey.r,5);
  }
  scene.dispose();engine.dispose();
 });
 it('preserves every ground triangle, normal and UV across tile seams',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),m=MeshBuilder.CreateGround('terrain',{width:220,height:220,subdivisions:110},scene),mat=new StandardMaterial('grass',scene);m.material=mat;
  const original=triangles([m]),tiles=chunkGround(m,80);expect(tiles.length).toBeGreaterThan(4);expect(triangles(tiles)).toEqual(original);expect(tiles.every(t=>t.material===mat)).toBe(true);scene.dispose();engine.dispose();
 });
 it('retains every instance with independent GPU matrix bindings per spatial batch',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),meshes:Mesh[]=[],batch=new Batches(scene,meshes),mat=new StandardMaterial('trim',scene);
  // A few hundred boxes are cheaper in one draw call than cut up for culling.
  for(let i=0;i<300;i++)batch.add('sills','box',mat,new Vector3(i<180?-400:400,4,i%10),Vector3.One());
  for(let i=0;i<1300;i++)batch.add('windows','box',mat,new Vector3(i<700?-400:400,4,i%10),Vector3.One());
  batch.finish();expect(meshes.map(m=>m.thinInstanceCount)).toEqual([300,700,600]);meshes.shift();expect(meshes[0].geometry===meshes[1].geometry).toBe(false);
  expect(meshes[0].getVerticesData('position')).toEqual(meshes[1].getVerticesData('position'));
  for(const [i,mesh] of meshes.entries()){const buffer=mesh.getVertexBuffer('world0')!.getData() as Float32Array;expect(buffer).toBeInstanceOf(Float32Array);expect(buffer.length).toBe(mesh.thinInstanceCount*16);expect(buffer[12]).toBe(i===0?-400:400);}
  expect(meshes[0].getVertexBuffer('world0')).not.toBe(meshes[1].getVertexBuffer('world0'));
  for(const mesh of meshes)expect(mesh.getBoundingInfo().boundingBox.maximumWorld.x-mesh.getBoundingInfo().boundingBox.minimumWorld.x).toBeLessThan(5);scene.dispose();engine.dispose();
 });
});
